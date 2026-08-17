import { NextResponse } from 'next/server'
import { err, isHHMM, minutesBetween, parseId } from '@/lib/api'
import { queryOne, run } from '@/lib/db'

export const dynamic = 'force-dynamic'

// POST /api/items — 新增时间槽
export async function POST(req: Request) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return err('请求体不是合法 JSON', 400)
  }
  const templateId = parseId(String(body.template_id ?? ''))
  if (!templateId) return err('template_id 无效', 400)
  if (!queryOne('SELECT id FROM schedule_templates WHERE id = ?', [templateId])) {
    return err('模板不存在', 404)
  }
  const startTime = body.start_time
  const endTime = body.end_time
  const taskName = typeof body.task_name === 'string' ? body.task_name.trim() : ''
  if (!isHHMM(startTime) || !isHHMM(endTime)) return err('时间格式需为 HH:MM', 400)
  if (minutesBetween(startTime, endTime) <= 0) return err('end_time 必须晚于 start_time', 400)
  if (!taskName) return err('task_name 不能为空', 400)

  let categoryId: number | null = null
  if (body.category_id != null && body.category_id !== '' && body.category_id !== 0) {
    const cid = parseId(String(body.category_id))
    if (!cid) return err('category_id 无效', 400)
    if (!queryOne('SELECT id FROM categories WHERE id = ?', [cid])) return err('分类不存在', 404)
    categoryId = cid
  }
  const note = typeof body.note === 'string' ? body.note.trim() : ''
  const sortOrder = queryOne<{ m: number }>('SELECT COALESCE(MAX(sort_order), 0) + 1 AS m FROM schedule_items WHERE template_id = ?', [templateId])?.m ?? 1

  const res = run(
    'INSERT INTO schedule_items (template_id, category_id, start_time, end_time, task_name, note, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [templateId, categoryId, startTime, endTime, taskName, note, sortOrder]
  )
  return NextResponse.json({ ok: true, id: res.lastInsertRowid }, { status: 201 })
}
