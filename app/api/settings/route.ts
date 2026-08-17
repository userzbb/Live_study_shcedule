import { NextResponse } from 'next/server'
import { err, getDisplaySettings, saveDisplaySettings } from '@/lib/api'
import type { DisplaySettings } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/settings — 展示端外观设置（深色/浅色、面板背景、强调色）
export async function GET() {
  return NextResponse.json({ settings: getDisplaySettings() })
}

// PUT /api/settings — 部分更新（theme / panel / accent）
export async function PUT(req: Request) {
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return err('请求体不是合法 JSON', 400)
  }
  const partial: Partial<DisplaySettings> = {}
  if ('theme' in body) {
    if (body.theme !== 'light' && body.theme !== 'dark') return err('theme 需为 light 或 dark', 400)
    partial.theme = body.theme
  }
  if ('panel' in body) {
    if (body.panel !== 'solid' && body.panel !== 'translucent' && body.panel !== 'transparent') {
      return err('panel 需为 solid / translucent / transparent', 400)
    }
    partial.panel = body.panel
  }
  if ('accent' in body) {
    if (typeof body.accent !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(body.accent)) {
      return err('accent 需为 #RRGGBB 格式', 400)
    }
    partial.accent = body.accent
  }
  if ('width' in body) {
    if (typeof body.width !== 'number' || !Number.isInteger(body.width) || body.width < 240 || body.width > 1000) {
      return err('width 需为 240–1000 的整数（px）', 400)
    }
    partial.width = body.width
  }
  if ('height' in body) {
    const ok =
      body.height === 0 ||
      (typeof body.height === 'number' &&
        Number.isInteger(body.height) &&
        body.height >= 400 &&
        body.height <= 2000)
    if (!ok) return err('height 需为 0（全高）或 400–2000 的整数（px）', 400)
    partial.height = body.height as number
  }
  if ('bottomImage' in body) {
    if (typeof body.bottomImage !== 'string' || body.bottomImage.length > 2048) {
      return err('bottomImage 需为字符串（URL 或路径，最长 2048 字符）', 400)
    }
    partial.bottomImage = body.bottomImage
  }
  if (Object.keys(partial).length === 0) return err('没有可更新的字段', 400)
  const settings = saveDisplaySettings(partial)
  return NextResponse.json({ ok: true, settings })
}