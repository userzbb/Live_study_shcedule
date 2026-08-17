import { NextResponse } from 'next/server'
import { nowIso, today } from '@/lib/db'
import type { NowInfo } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/now — 服务器时间（用于展示端校准时钟偏移）
export async function GET() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const info: NowInfo = {
    iso: nowIso(),
    date: today(),
    time: `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,
  }
  return NextResponse.json(info)
}
