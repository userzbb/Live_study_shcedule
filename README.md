# 考研直播学习动态作息表

考研直播学习（OBS 推流）用的**动态作息表**：展示端给观众看当前任务（自动高亮 + 倒计时 + 实时时钟 + 今日统计），管理端自己打卡、管理模板与分类。数据保存在本地 SQLite，重启不丢。

## 技术栈

- **Next.js 16**（App Router）+ React 19 + TypeScript
- **Tailwind CSS v4** + shadcn/ui（base-nova / Base UI）
- **SQLite**：Node 内置 `node:sqlite`（`DatabaseSync`，零依赖，需要 Node 22.5+）
- 包管理：pnpm；端口 **8854**

## 快速开始

> 需要 Node.js 22.5+（本机已验证 v26）。

```bash
pnpm install
pnpm dev -p 8854
```

或生产模式：

```bash
pnpm build && pnpm start -p 8854
```

首次启动自动建表并写入种子数据（6 个分类 + 「考研日常 v1」模板 13 个时间槽）。

## Docker 一键启动（推荐）

本机已配置 Docker + Docker Compose 时，一条命令拉起（生产模式，数据持久化到 `./data`）：

```bash
docker compose up -d --build
```

- 首次会构建镜像（含 pnpm 安装 + 生产构建），之后启动秒级。
- 基础镜像使用国内镜像源 `docker.m.daocloud.io`（若你的网络可直连 Docker Hub，把 Dockerfile 里的 `docker.m.daocloud.io/library/node:22-alpine` 改回 `node:22-alpine` 即可）。
- 访问：`http://127.0.0.1:8854`（展示端）/ `/admin`（管理端）。
- 数据保存在宿主机 `./data/schedule.db`，删容器不丢；删除该文件再启动即恢复种子数据。
- 停止/重启：`docker compose down` / `docker compose restart`。
- 容器内时区已设为 `Asia/Shanghai`，作息时间按本地时间计算。
- 注意：Docker 占用 8854 端口，需先停掉本机 `pnpm dev` / `next start` 再启动容器。

## 页面

| 地址 | 用途 |
|---|---|
| `http://127.0.0.1:8854` | 默认跳转到展示端 |
| `http://127.0.0.1:8854/display?theme=dark` | **OBS 展示端**（只读）：右侧 310px 作息列，透明背景，实时时钟 / 当前任务高亮 / 倒计时 / 今日统计。`theme=light` 可切浅色 |
| `http://127.0.0.1:8854/admin` | **管理端**：今日打卡（开始/完成/跳过/重置）、模板管理（折叠/展开、重命名、增删时间槽、激活/复制/删除）、历史统计、分类设置、**展示端外观设置** |

## OBS 接入步骤

1. 启动服务：`pnpm dev -p 8854`（或 build + start）。
2. OBS → 来源 → **浏览器** → 新建：
   - URL：`http://127.0.0.1:8854/display?theme=dark`
   - 宽度/高度：设为**整个画布**尺寸（如 2560x1440）
   - 页面自带透明背景与视口自适应，无需额外 CSS。
4. **字体一致性**：应用已使用 Windows 系统字体栈（Segoe UI + 微软雅黑），Chrome 与 OBS 显示一致。若仍想强制，可在 OBS 浏览器源「自定义 CSS」填入：
   ```css
   body, html { font-family: "Segoe UI", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif !important; }
   ```
3. 浏览器里打开 `/admin` 打卡，展示端 30 秒内自动同步。
4. **底部图片（可选）**：画布下方若还有剩余高度（如 1440 画布只用 920），可再加一个 OBS 浏览器源指向 `http://127.0.0.1:8854/display-bg`（尺寸设为剩余区域，如 310x520，放画布底部）。图片在「设置 → 展示端外观 → 底部图片」配置；也可用 `/display-bg?img=<url>` 临时指定。