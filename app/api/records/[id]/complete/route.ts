import { NextResponse } from 'next/server'
import { err, ensureRecord, parseId } from '@/lib/api'
import { nowIso, today, queryOne, run } from '@/lib/db'

export const dynamic = 'force-dynamic'

// POST /api/records/[id]/complete — 打卡完成（补打卡时自动补 actual_start）
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const itemId = parseId(id)
  if (!itemId) return err('无效的 item id', 400)
  if (!ensureRecord(itemId, today())) return err('时间槽不存在', 404)
  const iso = nowIso()
  const rec = queryOne<{ actual_start: string | null }>(
    'SELECT actual_start FROM daily_records WHERE record_date = ? AND schedule_item_id = ?',
    [today(), itemId]
  )
  if (rec && rec.actual_start) {
    run(
      "UPDATE daily_records SET status = 'completed', actual_end = ?, updated_at = datetime('now','localtime') WHERE record_date = ? AND schedule_item_id = ?",
      [iso, today(), itemId]
    )
  } else {
    run(
      "UPDATE daily_records SET status = 'completed', actual_start = ?, actual_end = ?, updated_at = datetime('now','localtime') WHERE record_date = ? AND schedule_item_id = ?",
      [iso, iso, today(), itemId]
    )
  }
  return NextResponse.json({ ok: true })
}
