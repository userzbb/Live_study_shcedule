'use client'

import { useCallback, useEffect, useState } from 'react'
import type { ActiveTemplate, DisplaySettings, NowInfo, TodayStats } from '@/lib/types'
import { currentTask, nextStudyTask } from '@/lib/display-logic'
import { Clock } from '@/components/display/Clock'
import { CurrentTaskCard } from '@/components/display/CurrentTaskCard'
import { ScheduleList } from '@/components/display/ScheduleList'
import { TodayStats as StatsCard } from '@/components/display/TodayStats'

/**
 * OBS 展示端（只读）：
 * - 满画布透明背景，作息表固定在右侧 310px 列
 * - ?theme=dark|light 切换主题（默认 dark，直接读 URL，避免 useSearchParams 的 Suspense 限制）
 * - 时钟用 /api/now 校准一次偏移后本地每秒 tick；模板+records+stats+settings 每 30s 轮询（隐藏时暂停）
 * - 外观：?theme= 优先，否则用持久化设置（/api/settings）；面板背景与强调色随设置应用
 */
export default function DisplayPage() {
  const [template, setTemplate] = useState<ActiveTemplate | null>(null)
  const [hasTemplate, setHasTemplate] = useState(true)
  const [stats, setStats] = useState<TodayStats | null>(null)
  const [nowMs, setNowMs] = useState<number | null>(null)
  const [offset, setOffset] = useState(0)
  const [settings, setSettings] = useState<DisplaySettings | null>(null)

  // 主题：URL ?theme= 优先，否则用持久化设置；body 背景保持透明（OBS 画布）
  useEffect(() => {
    const urlTheme = new URLSearchParams(window.location.search).get('theme')
    const isDark = urlTheme ? urlTheme !== 'light' : settings ? settings.theme === 'dark' : true
    document.documentElement.classList.toggle('dark', isDark)
    document.body.style.background = 'transparent'
  }, [settings])

  // 时钟：/api/now 校准偏移，本地每秒 tick（setState 均在回调内，非渲染期）
  useEffect(() => {
    let cancelled = false
    fetch('/api/now')
      .then((r) => r.json())
      .then((info: NowInfo) => {
        if (!cancelled) setOffset(Date.parse(info.iso) - Date.now())
      })
      .catch(() => {})
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [tplRes, statsRes, setRes] = await Promise.all([
        fetch('/api/template/active'),
        fetch('/api/stats/today'),
        fetch('/api/settings'),
      ])
      if (tplRes.ok) {
        setTemplate((await tplRes.json()) as ActiveTemplate)
        setHasTemplate(true)
      } else {
        setTemplate(null)
        setHasTemplate(false)
      }
      setStats(statsRes.ok ? ((await statsRes.json()) as TodayStats) : null)
      if (setRes.ok) {
        const body = (await setRes.json()) as { settings: DisplaySettings }
        setSettings(body.settings)
      }
    } catch {
      // 网络错误时保留旧数据
    }
  }, [])

  // 轮询：records+stats 每 30s（模板同源返回含打卡状态，60s 模板轮询已覆盖在 30s 内）；
  // 初始加载用 setTimeout 延迟，避免 effect 内同步 setState 触发级联渲染
  useEffect(() => {
    const t0 = window.setTimeout(() => {
      void refresh()
    }, 0)
    const id = window.setInterval(() => {
      if (!document.hidden) void refresh()
    }, 30_000)
    const onVis = () => {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearTimeout(t0)
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [refresh])

  // 服务器校准后的当前时间（由 state 派生，保持渲染纯净）
  const serverNow = nowMs == null ? null : new Date(nowMs + offset)
  const items = template?.items ?? []
  const nowMin =
    serverNow == null
      ? 0
      : serverNow.getHours() * 60 + serverNow.getMinutes() + serverNow.getSeconds() / 60
  const current = currentTask(items, nowMin)
  const nextStudy = nextStudyTask(items, current)

  // 面板高度：0 = 全高（跟随 OBS 源高度）；>0 = 固定高度（顶部对齐）
  const panelPosCls =
    settings && settings.height > 0 ? 'fixed top-0 right-0' : 'fixed inset-y-0 right-0'

  // 面板背景：实心（默认，清晰）/ 半透明 / 透明
  const panelCls =
    settings?.panel === 'transparent'
      ? 'bg-transparent'
      : settings?.panel === 'translucent'
        ? 'bg-white/85 backdrop-blur-xl dark:bg-black/60'
        : 'bg-white/95 backdrop-blur-xl dark:bg-zinc-950/95'

  return (
    <div
      className="h-screen w-screen overflow-hidden bg-transparent"
      style={{ '--accent': settings?.accent ?? '#4A90D9' } as React.CSSProperties}
    >
      <div
        style={{
          width: (settings?.width ?? 310) + 'px',
          height: settings && settings.height > 0 ? settings.height + 'px' : undefined,
        }}
        className={
          panelPosCls +
          ' flex flex-col gap-4 border-l border-black/10 p-4 dark:border-white/10 ' +
          panelCls
        }
      >
        <header className="text-center">
          <h1 className="truncate text-xl font-bold tracking-wide">
            {template ? template.template.name : '作息表'}
          </h1>
        </header>

        <Clock time={serverNow} />

        <CurrentTaskCard current={current} nextStudy={nextStudy} nowMinutes={nowMin} />

        {!hasTemplate ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-sm opacity-70">
            <div className="text-4xl">📋</div>
            <div>暂无激活模板</div>
            <a href="/admin" className="underline">
              前往 /admin 初始化
            </a>
          </div>
        ) : (
          <ScheduleList items={items} currentId={current?.item_id ?? null} />
        )}

        <StatsCard stats={stats} />
      </div>
    </div>
  )
}