import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import type { HistoryDay, HistoryResponse } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/history?days=30 — 按天聚合 completed/skipped/total（仅返回有记录的日期，倒序）
export async function GET(req: Request) {
  const url = new URL(req.url)
  const daysRaw = Number(url.searchParams.get('days') ?? '30')
  const days = Number.isFinite(daysRaw) ? Math.min(Math.max(Math.floor(daysRaw), 1), 365) : 30
  const from = new Date()
  from.setDate(from.getDate() - (days - 1))
  const p = (n: number) => String(n).padStart(2, '0')
  const fromStr = `${from.getFullYear()}-${p(from.getMonth() + 1)}-${p(from.getDate())}`

  const rows = query<{ record_date: string; completed: number; skipped: number; total: number }>(
    `SELECT record_date,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) AS skipped,
            COUNT(*) AS total
     FROM daily_records
     WHERE record_date >= ?
     GROUP BY record_date
     ORDER BY record_date DESC`,
    [fromStr]
  )
  const records: HistoryDay[] = rows.map((r) => ({
    date: r.record_date,
    completed: r.completed,
    skipped: r.skipped,
    total: r.total,
  }))
  const body: HistoryResponse = { days, records }
  return NextResponse.json(body)
}
