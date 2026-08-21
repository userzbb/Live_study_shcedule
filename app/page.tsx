'use client'

import { useEffect } from 'react'

/**
 * 首页导航：入口页，跳转 OBS 展示端 /display 与管理端 /admin
 * - 跟随系统深浅色（在 <html> 上切换 .dark，与展示端/管理端保持一致）
 * - 展示端同标签页跳转（侧键/后退可返回）；需新开标签用中键或 Ctrl+点击，方便复制 URL 给 OBS
 */
export default function Home() {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-10 p-6 pb-[12vh]">
      <header className="text-center">
        <h1 className="text-3xl font-bold">考研直播作息表</h1>
        <p className="mt-2 text-sm text-muted-foreground">直播学习动态作息表 · 选择入口</p>
      </header>

      <nav className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        <a
          href="/display?theme=dark"
          className="group rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-lg"
        >
          <div className="text-4xl">📺</div>
          <h2 className="mt-4 text-lg font-semibold">OBS 展示端</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            只读作息面板，用作 OBS 浏览器源
          </p>
          <p className="mt-4 font-mono text-xs text-muted-foreground group-hover:text-foreground">
            /display ↗
          </p>
        </a>

        <a
          href="/admin"
          className="group rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-lg"
        >
          <div className="text-4xl">🗂️</div>
          <h2 className="mt-4 text-lg font-semibold">管理后台</h2>
          <p className="mt-1 text-sm text-muted-foreground">打卡 · 模板 · 历史 · 分类设置</p>
          <p className="mt-4 font-mono text-xs text-muted-foreground group-hover:text-foreground">
            /admin →
          </p>
        </a>
      </nav>
    </main>
  )
}
