'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * 独立图片页（OBS 第二个浏览器源，放画布底部剩余区域）：
 * - 全屏展示「设置 → 展示端外观 → 底部图片」配置的图（object-cover）
 * - ?img=<url> 可临时覆盖；透明背景，尺寸由 OBS 源决定（如 310x520）
 * - 每 30s 轮询设置，改图后自动更新
 */
export default function DisplayBgPage() {
  const [img, setImg] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/settings')
      if (res.ok) {
        const body = (await res.json()) as { settings: { bottomImage: string } }
        setImg(body.settings.bottomImage.trim() || null)
      }
    } catch {
      // 网络错误时保留旧图
    }
  }, [])

  useEffect(() => {
    document.body.style.background = 'transparent'
    const t = window.setTimeout(() => {
      const q = new URLSearchParams(window.location.search).get('img')
      if (q) {
        setImg(q)
        return
      }
      void refresh()
    }, 0)
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh()
    }, 30_000)
    return () => {
      window.clearTimeout(t)
      window.clearInterval(id)
    }
  }, [refresh])

  if (!img) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-transparent">
        <p className="text-sm text-white/60">
          未配置图片 · 到 /admin「设置 → 展示端外观 → 底部图片」填写
        </p>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-transparent">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img} alt="" className="h-full w-full object-cover" />
    </div>
  )
}