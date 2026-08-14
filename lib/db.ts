// SQLite 连接：使用 Node 内置 node:sqlite（零依赖，Node 22.5+）
// 全局单例，首次连接自动建表 + seed。
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { seedIfEmpty } from './seed'

const DATA_DIR = path.join(process.cwd(), 'data')
const DB_PATH = path.join(DATA_DIR, 'schedule.db')

// 避免 dev HMR 时重复初始化
const g = globalThis as unknown as { __scheduleDb?: DatabaseSync }

export function getDb(): DatabaseSync {
  if (g.__scheduleDb) return g.__scheduleDb
  mkdirSync(DATA_DIR, { recursive: true })
  const db = new DatabaseSync(DB_PATH)
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(readFileSync(path.join(process.cwd(), 'lib/schema.sql'), 'utf-8'))
  seedIfEmpty(db)
  g.__scheduleDb = db
  return db
}

export function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  return getDb().prepare(sql).all(...params) as T[]
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
  return getDb().prepare(sql).get(...params) as T | undefined
}

export function run(sql: string, params: unknown[] = []): { changes: number; lastInsertRowid: number } {
  const res = getDb().prepare(sql).run(...params)
  return { changes: Number(res.changes), lastInsertRowid: Number(res.lastInsertRowid) }
}

export function today(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function nowIso(): string {
  return new Date().toISOString()
}
