import { NextResponse } from 'next/server'
import { err, isHHMM, minutesBetween, parseId } from '@/lib/api'
import { queryOne, run } from '@/lib/db'

export const dynamic = 'force-dynamic'

const FIELDS = ['category_id', 'start_time', 'end_time', 'task_name', 'note'] as const

// PUT /api/items/[id] — 部分更新
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const itemId = parseId(id)
  if (!itemId) return err('无效的 item id', 400)
  const existing = queryOne('SELECT id FROM schedule_items WHERE id = ?', [itemId])
  if (!existing) return err('时间槽不存在', 404)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return err('请求体不是合法 JSON', 400)
  }

  const sets: string[] = []
  const vals: unknown[] = []
  for (const f of FIELDS) {
    if (!(f in body)) continue
    const v = body[f]
    if (f === 'category_id') {
      const cid = v == null || v === '' || v === 0 ? null : parseId(String(v))
      if (v != null && v !== '' && v !== 0 && !cid) return err('category_id 无效', 400)
      if (cid && !queryOne('SELECT id FROM categories WHERE id = ?', [cid])) return err('分类不存在', 404)
      sets.push('category_id = ?')
      vals.push(cid)
    } else if (f === 'start_time' || f === 'end_time') {
      if (!isHHMM(v)) return err('时间格式需为 HH:MM', 400)
      sets.push(f + ' = ?')
      vals.push(v)
    } else if (f === 'task_name') {
      const s = typeof v === 'string' ? v.trim() : ''
      if (!s) return err('task_name 不能为空', 400)
      sets.push('task_name = ?')
      vals.push(s)
    } else if (f === 'note') {
      sets.push('note = ?')
      vals.push(typeof v === 'string' ? v.trim() : '')
    }
  }
  if (sets.length === 0) return err('没有可更新的字段', 400)

  // 若同时更新了时间，校验 start < end（基于当前库内值 + 本次更新）
  const cur = queryOne<{ start_time: string; end_time: string }>(
    'SELECT start_time, end_time FROM schedule_items WHERE id = ?',
    [itemId]
  )!
  const newStart = body.start_time != null ? String(body.start_time) : cur.start_time
  const newEnd = body.end_time != null ? String(body.end_time) : cur.end_time
  if (minutesBetween(newStart, newEnd) <= 0) return err('end_time 必须晚于 start_time', 400)

  vals.push(itemId)
  run(`UPDATE schedule_items SET ${sets.join(', ')} WHERE id = ?`, vals)
  return NextResponse.json({ ok: true })
}

// DELETE /api/items/[id] — 删除时间槽（历史记录 schedule_item_id 置 NULL 保留）
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const itemId = parseId(id)
  if (!itemId) return err('无效的 item id', 400)
  const existing = queryOne('SELECT id FROM schedule_items WHERE id = ?', [itemId])
  if (!existing) return err('时间槽不存在', 404)
  run('DELETE FROM schedule_items WHERE id = ?', [itemId])
  return NextResponse.json({ ok: true })
}
