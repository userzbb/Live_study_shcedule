// 服务端共享助手：仅供 Route Handlers / Server Components import，禁止进入 client 组件
import { NextResponse } from 'next/server'
import { query, queryOne, run, today } from '@/lib/db'
import type { Category, DisplaySettings, ScheduleItem, TemplateSummary, TodayStats } from '@/lib/types'

/** 统一错误响应 */
export function err(msg: string, status = 400): NextResponse {
  return NextResponse.json({ error: msg }, { status })
}

/** 解析动态路由参数为合法正整数 id；失败返回 null */
export function parseId(v: string | undefined): number | null {
  if (!v) return null
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** 校验 HH:MM 24 小时制时间 */
export function isHHMM(v: unknown): v is string {
  return typeof v === 'string' && HHMM_RE.test(v)
}

/** 两个 HH:MM 之间的分钟差（可能为负，由调用方 clamp） */
export function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  return eh * 60 + em - (sh * 60 + sm)
}

interface TemplateRow {
  id: number
  name: string
  description: string
  is_active: number
}

/** 当前激活模板（无则 null） */
export function getActiveTemplate(): { id: number; name: string; description: string } | null {
  const row = queryOne<TemplateRow>(
    'SELECT id, name, description FROM schedule_templates WHERE is_active = 1 LIMIT 1'
  )
  return row ? { id: row.id, name: row.name, description: row.description ?? '' } : null
}

/** 模板列表（含 item_count） */
export function templatesWithCount(): TemplateSummary[] {
  const rows = query<TemplateRow & { item_count: number }>(
    `SELECT t.id, t.name, t.description, t.is_active,
            (SELECT COUNT(*) FROM schedule_items i WHERE i.template_id = t.id) AS item_count
     FROM schedule_templates t
     ORDER BY t.id`
  )
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? '',
    is_active: !!r.is_active,
    item_count: r.item_count,
  }))
}

interface ItemRow {
  item_id: number
  start_time: string
  end_time: string
  task_name: string
  note: string
  category_id: number | null
  category_name: string | null
  category_color: string | null
  category_icon: string | null
  status: string | null
  actual_start: string | null
  actual_end: string | null
}

/** 模板 items + 当日打卡状态（LEFT JOIN daily_records，无记录映射为 pending） */
export function itemsWithStatus(templateId: number, date: string): ScheduleItem[] {
  const rows = query<ItemRow>(
    `SELECT i.id AS item_id, i.start_time, i.end_time, i.task_name, i.note,
            c.id AS category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
            r.status, r.actual_start, r.actual_end
     FROM schedule_items i
     LEFT JOIN categories c ON c.id = i.category_id
     LEFT JOIN daily_records r ON r.schedule_item_id = i.id AND r.record_date = ?
     WHERE i.template_id = ?
     ORDER BY i.start_time, i.sort_order`,
    [date, templateId]
  )
  return rows.map((r) => {
    const category: Category | null =
      r.category_id != null
        ? {
            id: r.category_id,
            name: r.category_name ?? '',
            color: r.category_color ?? '#888888',
            icon: r.category_icon ?? '',
          }
        : null
    return {
      item_id: r.item_id,
      start_time: r.start_time,
      end_time: r.end_time,
      task_name: r.task_name,
      note: r.note ?? '',
      category,
      status: (r.status ?? 'pending') as ScheduleItem['status'],
      actual_start: r.actual_start,
      actual_end: r.actual_end,
    }
  })
}

/** 打卡懒生成：确保今日该 item 有 daily_record（task_name 快照）。item 不存在返回 false */
export function ensureRecord(itemId: number, date: string): boolean {
  const item = queryOne<{
    category_id: number | null
    task_name: string
    start_time: string
    end_time: string
  }>(
    'SELECT category_id, task_name, start_time, end_time FROM schedule_items WHERE id = ?',
    [itemId]
  )
  if (!item) return false
  run(
    `INSERT OR IGNORE INTO daily_records
       (record_date, schedule_item_id, category_id, task_name_snapshot, planned_start, planned_end, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [date, itemId, item.category_id, item.task_name, item.start_time, item.end_time]
  )
  return true
}

/**
 * 今日统计口径（与 docs/implementation-plan.md 对齐，未定义处在此定死）：
 * - planned_minutes：所有 item 的 (end-start) 分钟和
 * - actual_minutes：completed → actual_end-actual_start；in_progress → now-actual_start；其余 0
 * - study_total：分类 ≠「休息」的 item 数（category 为 null 按学习项计）
 */
export function computeTodayStats(items: ScheduleItem[]): TodayStats {
  let planned = 0
  let actual = 0
  let completed = 0
  let skipped = 0
  let inProgress = 0
  let studyTotal = 0
  const nowMs = Date.now()
  for (const it of items) {
    planned += Math.max(0, minutesBetween(it.start_time, it.end_time))
    if (it.category?.name !== '休息') studyTotal++
    switch (it.status) {
      case 'completed':
        completed++
        if (it.actual_start && it.actual_end) {
          actual += Math.max(0, (Date.parse(it.actual_end) - Date.parse(it.actual_start)) / 60000)
        }
        break
      case 'in_progress':
        inProgress++
        if (it.actual_start) {
          actual += Math.max(0, (nowMs - Date.parse(it.actual_start)) / 60000)
        }
        break
      case 'skipped':
        skipped++
        break
    }
  }
  return {
    date: today(),
    planned_minutes: planned,
    actual_minutes: Math.round(actual),
    completed,
    skipped,
    in_progress: inProgress,
    study_total: studyTotal,
    done_of_total: `${completed}/${studyTotal}`,
  }
}

// ---- 展示端外观设置（app_meta 持久化） ----
const ACCENT_DEFAULT = '#4A90D9'
const WIDTH_MIN = 240
const WIDTH_MAX = 1000
const WIDTH_DEFAULT = 310
const HEIGHT_MIN = 400
const HEIGHT_MAX = 2000
const HEIGHT_DEFAULT = 0 // 0 = 全高
const SETTING_KEYS = {
  theme: 'display_theme',
  panel: 'display_panel',
  accent: 'display_accent',
  width: 'display_width',
  height: 'display_height',
  bottomImage: 'display_bottom_image',
} as const

/** 读取展示端外观设置（缺省：深色 / 实心 / #4A90D9 / 310px） */
export function getDisplaySettings(): DisplaySettings {
  const rows = query<{ key: string; value: string }>('SELECT key, value FROM app_meta')
  const map = new Map(rows.map((r) => [r.key, r.value]))
  const theme = map.get(SETTING_KEYS.theme) === 'light' ? 'light' : 'dark'
  const panel = map.get(SETTING_KEYS.panel)
  const validPanel: DisplaySettings['panel'] =
    panel === 'translucent' || panel === 'transparent' ? panel : 'solid'
  const rawAccent = map.get(SETTING_KEYS.accent)
  const accent = rawAccent && /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : ACCENT_DEFAULT
  const rawWidth = Number(map.get(SETTING_KEYS.width))
  const width =
    Number.isInteger(rawWidth) && rawWidth >= WIDTH_MIN && rawWidth <= WIDTH_MAX
      ? rawWidth
      : WIDTH_DEFAULT
  const rawHeight = Number(map.get(SETTING_KEYS.height))
  const height =
    rawHeight === 0 ||
    (Number.isInteger(rawHeight) && rawHeight >= HEIGHT_MIN && rawHeight <= HEIGHT_MAX)
      ? rawHeight
      : HEIGHT_DEFAULT
  const bottomImage = (map.get(SETTING_KEYS.bottomImage) ?? '').trim()
  return { theme, panel: validPanel, accent, width, height, bottomImage }
}

/** 保存展示端外观设置（upsert 到 app_meta），非法值回退当前值 */
export function saveDisplaySettings(partial: Partial<DisplaySettings>): DisplaySettings {
  const cur = getDisplaySettings()
  const next: DisplaySettings = {
    theme: partial.theme === 'light' || partial.theme === 'dark' ? partial.theme : cur.theme,
    panel:
      partial.panel === 'solid' || partial.panel === 'translucent' || partial.panel === 'transparent'
        ? partial.panel
        : cur.panel,
    accent: partial.accent && /^#[0-9a-fA-F]{6}$/.test(partial.accent) ? partial.accent : cur.accent,
    width:
      typeof partial.width === 'number' &&
      Number.isInteger(partial.width) &&
      partial.width >= WIDTH_MIN &&
      partial.width <= WIDTH_MAX
        ? partial.width
        : cur.width,
    height:
      partial.height === 0 ||
      (typeof partial.height === 'number' &&
        Number.isInteger(partial.height) &&
        partial.height >= HEIGHT_MIN &&
        partial.height <= HEIGHT_MAX)
        ? partial.height
        : cur.height,
    bottomImage:
      typeof partial.bottomImage === 'string' && partial.bottomImage.length <= 2048
        ? partial.bottomImage.trim()
        : cur.bottomImage,
  }
  const entries: [keyof typeof SETTING_KEYS, string][] = [
    ['theme', next.theme],
    ['panel', next.panel],
    ['accent', next.accent],
    ['width', String(next.width)],
    ['height', String(next.height)],
    ['bottomImage', next.bottomImage],
  ]
  for (const [k, v] of entries) {
    run(
      "INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now','localtime')",
      [SETTING_KEYS[k], v]
    )
  }
  return next
}