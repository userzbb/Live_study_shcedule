// 只读验证 API 层关键 SQL（对 data/schedule.db 执行，不写入）
// 注意：node:sqlite 的 prepare().all/get/run 是可变参数（...params），不是数组
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'

const db = new DatabaseSync(path.join(process.cwd(), 'data/schedule.db'), { readOnly: true })
db.exec('PRAGMA foreign_keys = ON;')

const d = new Date()
const p = (n) => String(n).padStart(2, '0')
const date = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())

const tpl = db.prepare('SELECT id, name, description FROM schedule_templates WHERE is_active = 1 LIMIT 1').get()
console.log('active template:', JSON.stringify(tpl))

const itemsSql = `
  SELECT i.id AS item_id, i.start_time, i.end_time, i.task_name, i.note,
         c.id AS category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
         r.status, r.actual_start, r.actual_end
  FROM schedule_items i
  LEFT JOIN categories c ON c.id = i.category_id
  LEFT JOIN daily_records r ON r.schedule_item_id = i.id AND r.record_date = ?
  WHERE i.template_id = ?
  ORDER BY i.start_time, i.sort_order`
const rows = db.prepare(itemsSql).all(date, tpl.id)
console.log('itemsWithStatus rows:', rows.length, '| statuses:', [...new Set(rows.map((r) => String(r.status)))].join(','))
console.log('first item:', JSON.stringify(rows[0]))

const tpls = db.prepare(`
  SELECT t.id, t.name, t.description, t.is_active,
         (SELECT COUNT(*) FROM schedule_items i WHERE i.template_id = t.id) AS item_count
  FROM schedule_templates t ORDER BY t.id`).all()
console.log('templates:', JSON.stringify(tpls))

const hist = db.prepare(`
  SELECT record_date,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
         SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) AS skipped,
         COUNT(*) AS total
  FROM daily_records
  WHERE record_date >= ?
  GROUP BY record_date
  ORDER BY record_date DESC`).all(date)
console.log('history rows:', hist.length)

const detail = db.prepare(`
  SELECT i.id AS item_id, i.start_time, i.end_time, i.task_name, i.note,
         c.id AS category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
  FROM schedule_items i
  LEFT JOIN categories c ON c.id = i.category_id
  WHERE i.template_id = ?
  ORDER BY i.start_time, i.sort_order`).all(tpl.id)
console.log('template detail items:', detail.length)

const cats = db.prepare('SELECT id, name, color, icon FROM categories ORDER BY sort_order, id').all()
console.log('categories:', cats.length)
db.close()
console.log('SQL 验证通过 ✓')
