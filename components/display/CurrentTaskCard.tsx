'use client'
import type { ScheduleItem } from '@/lib/types'
import { formatDuration, progressOf, timeToMinutes } from '@/lib/display-logic'

interface Props {
  current: ScheduleItem | null
  nextStudy: ScheduleItem | null
  nowMinutes: number
}

/** 当前任务卡：分类色条 + 进度条 + 本任务剩余 + 距下个学习任务 */
export function CurrentTaskCard({ current, nextStudy, nowMinutes }: Props) {
  const color = current?.category?.color ?? '#888888'
  const remaining = current ? formatDuration((timeToMinutes(current.end_time) - nowMinutes) * 60) : null
  const nextIn = nextStudy ? formatDuration((timeToMinutes(nextStudy.start_time) - nowMinutes) * 60) : null

  return (
    <section className="rounded-xl border border-black/10 bg-black/[0.03] p-3 dark:border-white/10 dark:bg-white/5">
      <div className="flex items-center gap-2.5">
        <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <div className="min-w-0 flex-1">
          <div className="text-[10px] tracking-[0.2em] uppercase opacity-50">当前任务</div>
          <div className="truncate text-lg leading-tight font-semibold">
            {current ? current.task_name : '——'}
          </div>
        </div>
        {current && (
          <div className="shrink-0 text-right">
            <div className="font-mono text-xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
              {remaining}
            </div>
            <div className="text-[10px] opacity-50">剩余</div>
          </div>
        )}
      </div>

      {current && (
        <div className="mt-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-1000 ease-linear"
              style={{ width: progressOf(current, nowMinutes) * 100 + '%', backgroundColor: 'var(--accent)' }}
            />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[11px] opacity-60 tabular-nums">
            <span>{current.start_time}</span>
            <span>{current.end_time}</span>
          </div>
        </div>
      )}

      {nextStudy && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-black/5 px-2.5 py-1.5 text-xs dark:bg-white/5">
          <span className="min-w-0 truncate opacity-80">
            下个学习任务：<span className="font-medium">{nextStudy.task_name}</span>{' '}
            <span className="font-mono tabular-nums">{nextStudy.start_time}</span>
          </span>
          <span className="shrink-0 font-mono font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>{nextIn}</span>
        </div>
      )}
    </section>
  )
}