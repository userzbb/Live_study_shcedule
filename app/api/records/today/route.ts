import { NextResponse } from 'next/server'
import { getActiveTemplate, itemsWithStatus, err } from '@/lib/api'
import { today } from '@/lib/db'
import type { ActiveTemplate } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/records/today — 与 template/active 同构（admin「今日」页签用）
export async function GET() {
  const tpl = getActiveTemplate()
  if (!tpl) return err('暂无激活模板，请到 /admin 初始化', 404)
  const items = itemsWithStatus(tpl.id, today())
  const body: ActiveTemplate = { template: tpl, date: today(), items }
  return NextResponse.json(body)
}
