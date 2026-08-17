import { NextResponse } from 'next/server'
import { err } from '@/lib/api'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

const COLOR_RE = /^#[0-9a-fA-F]{6}$/

// GET /api/categories — 分类列表
export async function GET() {
  const db = getDb()
  const rows = db
    .prepare('SELECT id, name, color, icon FROM categories ORDER BY sort_order, id')
    .all() as { id: number; name: string; color: string; icon: string }[]
  return NextResponse.json({ categories: rows })
}

// POST /api/categories — 新建分类
export async function POST(req: Request) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return err('请求体不是合法 JSON', 400)
  }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const color = typeof body.color === 'string' ? body.color.trim() : ''
  const icon = typeof body.icon === 'string' ? body.icon.trim() : ''
  if (!name) return err('name 不能为空', 400)
  if (!COLOR_RE.test(color)) return err('color 需为 #RRGGBB 格式', 400)
  const db = getDb()
  const sortOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS m FROM categories').get() as { m: number }).m
  try {
    const res = db
      .prepare('INSERT INTO categories (name, color, icon, sort_order) VALUES (?, ?, ?, ?)')
      .run(name, color, icon, sortOrder)
    return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) }, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('UNIQUE')) return err('分类名已存在', 400)
    return err('创建分类失败: ' + msg, 500)
  }
}
