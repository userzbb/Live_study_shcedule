import { NextResponse } from 'next/server'
import { err, parseId } from '@/lib/api'
import { query, queryOne, run } from '@/lib/db'
import type { Category } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/templates/[id] — 模板详情 + 时间槽（admin 编辑用，不含打卡状态）
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const tplId = parseId(id)
  if (!tplId) return err('无效的模板 id', 400)
  const tpl = queryOne<{ id: number; name: string; description: string }>(
    'SELECT id, name, description FROM schedule_templates WHERE id = ?',
    [tplId]
  )
  if (!tpl) return err('模板不存在', 404)
  const rows = query<{
    item_id: number
    start_time: string
    end_time: string
    task_name: string
    note: string
    category_id: number | null
    category_name: string | null
    category_color: string | null
    category_icon: string | null
  }>(
    `SELECT i.id AS item_id, i.start_time, i.end_time, i.task_name, i.note,
            c.id AS category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon
     FROM schedule_items i
     LEFT JOIN categories c ON c.id = i.category_id
     WHERE i.template_id = ?
     ORDER BY i.start_time, i.sort_order`,
    [tplId]
  )
  const items = rows.map((r) => {
    const category: Category | null =
      r.category_id != null
        ? { id: r.category_id, name: r.category_name ?? '', color: r.category_color ?? '#888888', icon: r.category_icon ?? '' }
        : null
    return {
      item_id: r.item_id,
      start_time: r.start_time,
      end_time: r.end_time,
      task_name: r.task_name,
      note: r.note ?? '',
      category,
    }
  })
  return NextResponse.json({ template: tpl, items })
}

// PUT /api/templates/[id] — 重命名 / 改描述（部分更新）
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const tplId = parseId(id)
  if (!tplId) return err('无效的模板 id', 400)
  const exists = queryOne<{ id: number }>('SELECT id FROM schedule_templates WHERE id = ?', [tplId])
  if (!exists) return err('模板不存在', 404)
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
  if ('description' in body) {
    sets.push('description = ?')
    vals.push(typeof body.description === 'string' ? body.description.trim() : '')
  }
  if (sets.length === 0) return err('没有可更新的字段', 400)
  sets.push("updated_at = datetime('now','localtime')")
  vals.push(tplId)
  run(`UPDATE schedule_templates SET ${sets.join(', ')} WHERE id = ?`, vals)
  return NextResponse.json({ ok: true })
}

// DELETE /api/templates/[id] — 删除模板（激活模板不可删）
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const tplId = parseId(id)
  if (!tplId) return err('无效的模板 id', 400)
  const tpl = queryOne<{ is_active: number }>('SELECT is_active FROM schedule_templates WHERE id = ?', [tplId])
  if (!tpl) return err('模板不存在', 404)
  if (tpl.is_active === 1) return err('不能删除当前激活的模板', 400)
  run('DELETE FROM schedule_templates WHERE id = ?', [tplId])
  return NextResponse.json({ ok: true })
}
