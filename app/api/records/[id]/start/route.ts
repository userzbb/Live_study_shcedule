import { NextResponse } from 'next/server'
import { err, ensureRecord, parseId } from '@/lib/api'
import { nowIso, today, run } from '@/lib/db'

export const dynamic = 'force-dynamic'

// POST /api/records/[id]/start — 打卡开始（懒生成记录，已开始则幂等返回 200）
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const itemId = parseId(id)
  if (!itemId) return err('无效的 item id', 400)
  if (!ensureRecord(itemId, today())) return err('时间槽不存在', 404)
  const iso = nowIso()
  run(
    "UPDATE daily_records SET status = 'in_progress', actual_start = ?, updated_at = datetime('now','localtime') WHERE record_date = ? AND schedule_item_id = ?",
    [iso, today(), itemId]
  )
  return NextResponse.json({ ok: true })
}
