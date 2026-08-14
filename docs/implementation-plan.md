# 直播学习动态作息表 — 实施计划（交接文档）

> 本文件写给**下一个接手的 agent**。旧计划（FastAPI + Vite）已废弃，全部作废，以本文为准。

## 一、项目目标

考研直播学习（OBS 推流）用的**动态作息表**：
- **OBS 展示端**（`/display`）：只读，给观众看当前任务，自动高亮 + 倒计时 + 实时时钟 + 今日统计。
- **管理端**（`/admin`）：自己在 Chrome 打开，管理模板/时间槽/分类，打卡（开始/完成/跳过），看历史统计。
- 数据存 SQLite，持久化到本地。

## 二、最终技术栈（已和用户敲定，不要改）

- **框架**：Next.js 16（App Router）+ React 19 + TypeScript
- **构建/样式**：Tailwind CSS **v4**（`@import "tailwindcss"` + `@theme`，**无 tailwind.config**）+ shadcn/ui（`base-nova` 风格，用 **Base UI**，不是 Radix）
- **SQLite**：Node 内置 **`node:sqlite`**（`DatabaseSync`），**零依赖**，Node 22.5+。已在本机验证可用。
- **包管理**：pnpm（已配置）
- **端口**：**8854**（OBS 和 admin 都访问 `http://127.0.0.1:8854`）

## 三、当前进度（2026-08-15 交接时）

### ✅ 已完成
1. **项目脚手架**：Next.js 16 + TS + Tailwind v4 + ESLint + Turbopack，位于项目根目录。
   - `app/`、`components/`、`lib/`、`public/`、`package.json`、`next.config.ts`、`postcss.config.mjs`、`tsconfig.json`
2. **shadcn/ui 已初始化**，`components/ui/` 已添加：`button card dialog input label select separator tabs table badge dropdown-menu textarea alert`
   - 风格为 `base-nova`，import 用 `@/components/ui/xxx`
   - `lib/utils.ts` 有 `cn()` 工具函数
3. **数据库层**（`lib/`）：
   - `lib/types.ts` — 前后端共享类型（Category / ScheduleItem / ActiveTemplate / TodayStats / NowInfo / TemplateSummary / HistoryDay / HistoryResponse / RecordStatus）
   - `lib/schema.sql` — 5 张表 DDL（categories / schedule_templates / schedule_items / daily_records / app_meta）
   - `lib/db.ts` — node:sqlite 单例 + 建表 + seed 调用，导出 `query/queryOne/run/today/nowIso`
   - `lib/seed.ts` — 6 分类 + 13 时间槽（见下方）
   - ⚠️ **数据库层尚未最终验证**（`pnpm dlx tsx` 测试被中断，下一步先验证）

### ❌ 未完成（按顺序做）
1. **验证数据库层**：`pnpm dlx tsx -e "import {query} from './lib/db'; console.log(query('SELECT COUNT(*) c FROM schedule_items'))"`
2. **API 路由**：`app/api/` 下所有 route handlers（见「四、API 规范」）
3. **display 展示页**：`app/display/page.tsx`（OBS 用，见「六、display 关键设计」）
4. **admin 管理页**：`app/admin/page.tsx`（见「五、admin 页面结构」）
5. **根布局/首页**：`app/layout.tsx` 已存在（shadcn 生成），`app/page.tsx` 改成跳转到 `/display` 或 `/admin`（默认 `/display`）
6. **README.md** 重写：开发流程 + OBS 配置步骤
7. **端到端验证**：跑通后 OBS 接入

## 四、API 规范（route handlers）

放在 `app/api/.../route.ts`，全部服务端执行，import 自 `@/lib/db`、`@/lib/types`。

### 只读（display 用）
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/template/active` | 当前激活模板 + items（**items 要 LEFT JOIN daily_records 今日状态**） |
| GET | `/api/records/today` | 同 active，返回 `{template, date, items[]}`，item 含 `status/actual_start/actual_end` |
| GET | `/api/stats/today` | `{date, planned_minutes, actual_minutes, completed, skipped, in_progress, study_total, done_of_total}` |
| GET | `/api/now` | `{iso, date, time}` |

### 打卡（admin 用）
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/records/[id]/start` | 懒生成记录 + status='in_progress' + actual_start=nowIso |
| POST | `/api/records/[id]/complete` | status='completed' + actual_end=nowIso |
| POST | `/api/records/[id]/skip` | status='skipped' |
| POST | `/api/records/[id]/reset` | status='pending' |

### CRUD（admin 用）
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/items` | body `{template_id, category_id?, start_time, end_time, task_name, note?}` |
| PUT | `/api/items/[id]` | 部分更新 |
| DELETE | `/api/items/[id]` | |
| GET | `/api/templates` | 模板列表（含 item_count） |
| POST | `/api/templates` | `{name, description?, copy_from_active?}` |
| POST | `/api/templates/[id]/activate` | 全置 0 后置 1 |
| DELETE | `/api/templates/[id]` | 不能删激活的 |
| GET | `/api/categories` | 列表 |
| POST | `/api/categories` | `{name, color, icon?}` |
| PUT | `/api/categories/[id]` | |
| DELETE | `/api/categories/[id]` | |
| GET | `/api/history?days=30` | 按天聚合 completed/skipped/total |

### 懒生成记录逻辑（打卡时）
```ts
// 确保今日该 item 有 record；无则插入（task_name_snapshot 快照）
db.prepare(`INSERT OR IGNORE INTO daily_records
  (record_date, schedule_item_id, category_id, task_name_snapshot, planned_start, planned_end, status)
  VALUES (?, ?, ?, ?, ?, ?, 'pending')`)
  .run(today(), itemId, item.category_id, item.task_name, item.start_time, item.end_time)
```

### items 查询（display 用，含今日状态）
```sql
SELECT i.id AS item_id, i.start_time, i.end_time, i.task_name, i.note,
       c.id AS category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
       r.status, r.actual_start, r.actual_end
FROM schedule_items i
LEFT JOIN categories c ON c.id = i.category_id
LEFT JOIN daily_records r ON r.schedule_item_id = i.id AND r.record_date = ?
WHERE i.template_id = ?
ORDER BY i.start_time
```

## 五、admin 页面结构（`app/admin/page.tsx`，client component）

用 shadcn Tabs 分 4 页签：
- **今日**：模板 items 列表，每行 `[开始][✓完成][跳过]` 按钮 → POST 打卡 → 刷新
- **模板**：模板列表（激活标记）+ 增删时间槽（Dialog 编辑）+ 新建模板 + 切换激活
- **历史**：`/api/history?days=30` 表格展示
- **设置**：分类 CRUD（颜色用 color input）

## 六、display 关键设计（`app/display/page.tsx`）

**布局要点（用户明确要求）**：
- 页面 = **满画布大小**（浏览器源设成整个 OBS 画布，如 2560x1440），**透明背景**
- 作息表固定在**右侧 310px 列**：`fixed inset-y-0 right-0 w-[310px]`
- 用户画布 1440p 输出 1080p；所以页面用 viewport 自适应（`w-screen h-screen bg-transparent`），不写死尺寸

**主题**：`?theme=light|dark` URL 参数，默认 dark。`page.tsx` 里 `if (theme==='dark') document.documentElement.classList.add('dark')`（server component 里用 client component 处理，或直接页面设 `className="dark"`——简单起见：client component 用 useEffect 设置）。

**展示内容（自上而下）**：
1. 标题（模板名）
2. 实时时钟（`/api/now` 校准一次偏移，本地每秒 tick，**不要每秒打 API**）
3. 当前任务卡（高亮：左侧色条 = 分类色，休息类灰色；进度条）
4. 倒计时（本任务剩余 / 距下个学习任务）
5. 作息列表（已完成 ✓ 划线 / 进行中 ▶ / 跳过 – / 当前高亮）
6. 今日统计（计划 / 实际 / 完成）

**轮询间隔**：模板每 60s、records+stats 每 30s、时钟本地每秒。

**当前任务算法**（本地算，不用轮询）：items 按 start_time 排序，找 `start<=now<end` 的 index；"下个任务"找 index 之后第一个非"休息"分类的 item。

## 七、Seed 数据（已在 lib/seed.ts）

**分类**：数学#4A90D9 / 英语#50B86E / 政治#D94A4A / 专业课#9B59B6 / 休息#888888 / 复盘#D9A74A

**模板「考研日常 v1」**（8:00-23:30，午休 12:30-14:00，晚休 18:00-20:00）：
08:00英语单词 / 08:30数学上午场 / 10:30课间 / 10:45数学续 / 12:30午休 / 14:00专业课一场 / 16:00课间 / 16:15英语阅读 / 18:00晚休 / 20:00专业课二场 / 21:30政治 / 22:30数学错题 / 23:15当日复盘

## 八、已知坑（重要）

1. **node:sqlite 是 Node 内置**，`DatabaseSync` 同步 API。Next 打包没问题，但**只能服务端 import**，不能进 client 组件。
2. **dev HMR 重复初始化**：db 单例要挂 `globalThis`（lib/db.ts 已处理）。
3. **shadcn 是新版 base-nova 风格**：组件用 `@base-ui/react/*`，不是 Radix。别按旧文档用 `@radix-ui/*`。
4. **Tailwind v4 无 tailwind.config**：颜色用 `@theme inline`（在 app/globals.css 里）。加自定义颜色进 `@theme`。
5. **Windows 控制台中文乱码**是编码问题，不影响数据（数据是 UTF-8）。
6. 旧 FastAPI/Vite 代码已在 git 历史里，工作区已清理。

## 九、验证方式

1. `pnpm dev`（或 `pnpm build && pnpm start`）→ `http://127.0.0.1:8854`
2. `/admin` 初始化/查看数据
3. `/display?theme=dark` 看到展示端，时钟走动、当前任务高亮
4. 管理端打卡 → 展示端 30s 内同步 ✓
5. OBS 浏览器源 → URL `http://127.0.0.1:8854/display?theme=dark`，尺寸设成整个画布
6. 重启后端 → 数据保留（SQLite 持久化）

## 十、端口

Next 默认 3000，用户要 8854。用 `pnpm start -p 8854` / `next start -p 8854`，README 里写清楚。dev 时也可 `next dev -p 8854`。
