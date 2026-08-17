// 临时验证脚本：验证 node:sqlite + schema.sql + seed.ts（Node 26 原生 TS 类型剥离）
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const DATA_DIR = path.join(process.cwd(), 'data')
mkdirSync(DATA_DIR, { recursive: true })
const db = new DatabaseSync(path.join(DATA_DIR, 'schedule.db'))
db.exec('PRAGMA foreign_keys = ON;')
db.exec(readFileSync(path.join(process.cwd(), 'lib/schema.sql'), 'utf-8'))

const { seedIfEmpty } = await import('../lib/seed.ts')
seedIfEmpty(db)

const one = (sql) => db.prepare(sql).get().c
console.log(JSON.stringify({
  categories: one('SELECT COUNT(*) c FROM categories'),
  templates: one('SELECT COUNT(*) c FROM schedule_templates'),
  items: one('SELECT COUNT(*) c FROM schedule_items'),
}, null, 2))
console.log('--- categories ---')
console.log(db.prepare('SELECT id, name, color FROM categories ORDER BY sort_order').all())
console.log('--- items (first 3) ---')
console.log(db.prepare('SELECT id, start_time, end_time, task_name FROM schedule_items ORDER BY sort_order LIMIT 3').all())
