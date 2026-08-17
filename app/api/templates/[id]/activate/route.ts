import { NextResponse } from 'next/server'
import { err, parseId } from '@/lib/api'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

// POST /api/templates/[id]/activate — 切换激活模板（事务：全置 0 后目标置 1）
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const tplId = parseId(id)
  if (!tplId) return err('无效的模板 id', 400)
  const db = getDb()
  const existing = db.prepare('SELECT id FROM schedule_templates WHERE id = ?').get(tplId) as { id: number } | undefined
  if (!existing) return err('模板不存在', 404)
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE schedule_templates SET is_active = 0').run()
    db.prepare("UPDATE schedule_templates SET is_active = 1, updated_at = datetime('now','localtime') WHERE id = ?").run(tplId)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    return err('激活失败: ' + (e instanceof Error ? e.message : String(e)), 500)
  }
  return NextResponse.json({ ok: true })
}
