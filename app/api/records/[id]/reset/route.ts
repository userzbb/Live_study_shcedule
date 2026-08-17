import { NextResponse } from 'next/server'
import { err, ensureRecord, parseId } from '@/lib/api'
import { today, run } from '@/lib/db'

export const dynamic = 'force-dynamic'

// POST /api/records/[id]/reset — 重置为 pending（懒生成记录）
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const itemId = parseId(id)
  if (!itemId) return err('无效的 item id', 400)
  if (!ensureRecord(itemId, today())) return err('时间槽不存在', 404)
  run(
    "UPDATE daily_records SET status = 'pending', actual_start = NULL, actual_end = NULL, updated_at = datetime('now','localtime') WHERE record_date = ? AND schedule_item_id = ?",
    [today(), itemId]
  )
  return NextResponse.json({ ok: true })
}
