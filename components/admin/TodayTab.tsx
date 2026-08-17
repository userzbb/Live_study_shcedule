'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { ActiveTemplate, TodayStats } from '@/lib/types'
import { cn } from '@/lib/utils'

const STATUS_META: Record<string, { label: string; cls: string }> = {
  pending: { label: '未开始', cls: 'bg-muted text-muted-foreground' },
  in_progress: { label: '进行中', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  completed: { label: '已完成', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
  skipped: { label: '已跳过', cls: 'bg-muted text-muted-foreground' },
  partial: { label: '部分', cls: 'bg-blue-500/15 text-blue-700 dark:text-blue-400' },
}

export function TodayTab({ onGoTemplates }: { onGoTemplates: () => void }) {
  const [data, setData] = useState<ActiveTemplate | null>(null)
  const [stats, setStats] = useState<TodayStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [tplRes, statsRes] = await Promise.all([
        fetch('/api/records/today'),
        fetch('/api/stats/today'),
      ])
      setData(tplRes.ok ? ((await tplRes.json()) as ActiveTemplate) : null)
      setStats(statsRes.ok ? ((await statsRes.json()) as TodayStats) : null)
      setError(null)
    } catch (e) {
      setError('加载失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void refresh()
    }, 0)
    return () => window.clearTimeout(t)
  }, [refresh])

  const act = useCallback(
    async (itemId: number, action: 'start' | 'complete' | 'skip' | 'reset') => {
      setBusy(itemId)
      try {
        const res = await fetch('/api/records/' + itemId + '/' + action, { method: 'POST' })
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
        await refresh()
      } catch (e) {
        setError('操作失败：' + (e instanceof Error ? e.message : String(e)))
      } finally {
        setBusy(null)
      }
    },
    [refresh]
  )

  if (loading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">加载中…</div>
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-12 text-center">
        <div className="text-4xl">📋</div>
        <p className="text-sm text-muted-foreground">今日暂无激活模板，无法打卡。</p>
        <Button onClick={onGoTemplates}>去「模板」页签初始化</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {stats ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-xl border p-3 text-sm">
          <span className="text-muted-foreground">
            计划 <b className="text-foreground tabular-nums">{stats.planned_minutes} 分</b>
          </span>
          <span className="text-muted-foreground">
            实际 <b className="text-foreground tabular-nums">{stats.actual_minutes} 分</b>
          </span>
          <span className="text-muted-foreground">
            完成 <b className="text-emerald-600 tabular-nums dark:text-emerald-400">{stats.done_of_total}</b>
          </span>
          <span className="ml-auto font-mono text-xs text-muted-foreground">{data.date}</span>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {data.items.map((it) => {
          const meta = STATUS_META[it.status] ?? STATUS_META.pending
          const rowBusy = busy === it.item_id
          return (
            <div
              key={it.item_id}
              className="flex flex-wrap items-center gap-3 rounded-xl border p-3"
            >
              <span
                className="h-8 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: it.category?.color ?? '#888888' }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{it.task_name}</span>
                  {it.category ? (
                    <span className="shrink-0 text-xs text-muted-foreground">{it.category.name}</span>
                  ) : null}
                </div>
                <div className="font-mono text-xs text-muted-foreground tabular-nums">
                  {it.start_time} – {it.end_time}
                </div>
              </div>
              <Badge className={cn(meta.cls)}>{meta.label}</Badge>
              <div className="flex gap-1.5">
                {it.status === 'pending' || it.status === 'skipped' ? (
                  <Button size="sm" onClick={() => act(it.item_id, 'start')} disabled={rowBusy}>
                    开始
                  </Button>
                ) : null}
                {it.status === 'pending' ? (
                  <Button size="sm" variant="outline" onClick={() => act(it.item_id, 'skip')} disabled={rowBusy}>
                    跳过
                  </Button>
                ) : null}
                {it.status === 'in_progress' ? (
                  <Button size="sm" onClick={() => act(it.item_id, 'complete')} disabled={rowBusy}>
                    ✓ 完成
                  </Button>
                ) : null}
                {it.status !== 'pending' ? (
                  <Button size="sm" variant="ghost" onClick={() => act(it.item_id, 'reset')} disabled={rowBusy}>
                    重置
                  </Button>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
