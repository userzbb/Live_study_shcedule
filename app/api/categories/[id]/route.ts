import { NextResponse } from 'next/server'
import { err, parseId } from '@/lib/api'
import { queryOne, run } from '@/lib/db'

export const dynamic = 'force-dynamic'

const COLOR_RE = /^#[0-9a-fA-F]{6}$/

// PUT /api/categories/[id] — 部分更新（name / color / icon）
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cid = parseId(id)
  if (!cid) return err('无效的分类 id', 400)
  const existing = queryOne('SELECT id FROM categories WHERE id = ?', [cid])
  if (!existing) return err('分类不存在', 404)
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return err('请求体不是合法 JSON', 400)
  }
  const sets: string[] = []
  const vals: unknown[] = []
  if ('name' in body) {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) return err('name 不能为空', 400)
    sets.push('name = ?')
    vals.push(name)
  }
  if ('color' in body) {
    const color = typeof body.color === 'string' ? body.color.trim() : ''
    if (!COLOR_RE.test(color)) return err('color 需为 #RRGGBB 格式', 400)
    sets.push('color = ?')
    vals.push(color)
  }
  if ('icon' in body) {
    sets.push('icon = ?')
    vals.push(typeof body.icon === 'string' ? body.icon.trim() : '')
  }
  if (sets.length === 0) return err('没有可更新的字段', 400)
  try {
    vals.push(cid)
    run(`UPDATE categories SET ${sets.join(', ')} WHERE id = ?`, vals)
    return NextResponse.json({ ok: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('UNIQUE')) return err('分类名已存在', 400)
    return err('更新失败: ' + msg, 500)
  }
}

// DELETE /api/categories/[id] — 删除分类（关联 items 的 category_id 置 NULL）
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const cid = parseId(id)
  if (!cid) return err('无效的分类 id', 400)
  const existing = queryOne('SELECT id FROM categories WHERE id = ?', [cid])
  if (!existing) return err('分类不存在', 404)
  run('DELETE FROM categories WHERE id = ?', [cid])
  return NextResponse.json({ ok: true })
}
