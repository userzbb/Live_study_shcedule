import { NextResponse } from 'next/server'
import { err, getActiveTemplate, templatesWithCount } from '@/lib/api'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

// GET /api/templates — 模板列表（含 item_count、is_active）
export async function GET() {
  return NextResponse.json({ templates: templatesWithCount() })
}

// POST /api/templates — 新建模板；copy_from_active=true 时复制激活模板的全部时间槽
export async function POST(req: Request) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return err('请求体不是合法 JSON', 400)
  }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (!name) return err('name 不能为空', 400)
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  const copyFromActive = body.copy_from_active === true

  const db = getDb()
  const source = copyFromActive ? getActiveTemplate() : null
  if (copyFromActive && !source) return err('当前没有激活模板可复制', 400)

  db.exec('BEGIN')
  try {
    const ins = db
      .prepare('INSERT INTO schedule_templates (name, description, is_active) VALUES (?, ?, 0)')
      .run(name, description)
    const tplId = Number(ins.lastInsertRowid)
    if (source) {
      const items = db
        .prepare(
          'SELECT category_id, start_time, end_time, task_name, note, sort_order FROM schedule_items WHERE template_id = ? ORDER BY sort_order'
        )
        .all(source.id) as {
        category_id: number | null
        start_time: string
        end_time: string
        task_name: string
        note: string
        sort_order: number
      }[]
      const insItem = db.prepare(
        'INSERT INTO schedule_items (template_id, category_id, start_time, end_time, task_name, note, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      for (const it of items) {
        insItem.run(tplId, it.category_id, it.start_time, it.end_time, it.task_name, it.note, it.sort_order)
      }
    }
    db.exec('COMMIT')
    return NextResponse.json({ ok: true, id: tplId }, { status: 201 })
  } catch (e) {
    db.exec('ROLLBACK')
    return err('创建模板失败: ' + (e instanceof Error ? e.message : String(e)), 500)
  }
}
