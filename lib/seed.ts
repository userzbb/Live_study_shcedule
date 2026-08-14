// 首次启动写入默认数据：6 个分类 + 「考研日常 v1」模板（13 个时间槽）
import type { DatabaseSync } from 'node:sqlite'

const CATEGORIES: [string, string, string, number][] = [
  // name, color, icon, sort_order
  ['数学', '#4A90D9', '📐', 1],
  ['英语', '#50B86E', '🧠', 2],
  ['政治', '#D94A4A', '🏛️', 3],
  ['专业课', '#9B59B6', '📖', 4],
  ['休息', '#888888', '☕', 5],
  ['复盘', '#D9A74A', '📋', 6],
]

const TEMPLATE_ITEMS: [string, string, string, string][] = [
  // start, end, task_name, category
  ['08:00', '08:30', '英语单词', '英语'],
  ['08:30', '10:30', '数学（上午场）', '数学'],
  ['10:30', '10:45', '课间休息', '休息'],
  ['10:45', '12:30', '数学（上午场·续）', '数学'],
  ['12:30', '14:00', '午餐 / 午休', '休息'],
  ['14:00', '16:00', '专业课（第一场）', '专业课'],
  ['16:00', '16:15', '课间休息', '休息'],
  ['16:15', '18:00', '英语阅读 / 真题', '英语'],
  ['18:00', '20:00', '晚餐 / 晚休', '休息'],
  ['20:00', '21:30', '专业课（第二场）', '专业课'],
  ['21:30', '22:30', '政治（网课 / 刷题）', '政治'],
  ['22:30', '23:15', '数学错题复盘', '数学'],
  ['23:15', '23:30', '当日复盘 / 明日计划', '复盘'],
]

export function seedIfEmpty(db: DatabaseSync): void {
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number }
  if (c > 0) return

  const insCat = db.prepare('INSERT INTO categories (name, color, icon, sort_order) VALUES (?, ?, ?, ?)')
  for (const [name, color, icon, sort] of CATEGORIES) insCat.run(name, color, icon, sort)

  const catIds = new Map<string, number>()
  for (const row of db.prepare('SELECT id, name FROM categories').all() as { id: number; name: string }[]) {
    catIds.set(row.name, row.id)
  }

  const insTpl = db.prepare(
    `INSERT INTO schedule_templates (name, description, is_active) VALUES (?, ?, 1)`,
  )
  const tplId = Number(insTpl.run('考研日常 v1', '8:00-23:30 · 午休 12:30-14:00 · 晚休 18:00-20:00').lastInsertRowid)

  const insItem = db.prepare(
    `INSERT INTO schedule_items (template_id, category_id, start_time, end_time, task_name, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
  TEMPLATE_ITEMS.forEach(([start, end, task, cat], i) => {
    insItem.run(tplId, catIds.get(cat), start, end, task, i + 1)
  })
}
