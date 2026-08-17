import { NextResponse } from 'next/server'
import { computeTodayStats, getActiveTemplate, itemsWithStatus } from '@/lib/api'
import { today } from '@/lib/db'
import type { TodayStats } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/stats/today — 今日统计（无激活模板时返回全 0）
export async function GET() {
  const tpl = getActiveTemplate()
  let stats: TodayStats
  if (!tpl) {
    stats = {
      date: today(),
      planned_minutes: 0,
      actual_minutes: 0,
      completed: 0,
      skipped: 0,
      in_progress: 0,
      study_total: 0,
      done_of_total: '0/0',
    }
  } else {
    stats = computeTodayStats(itemsWithStatus(tpl.id, today()))
  }
  return NextResponse.json(stats)
}
