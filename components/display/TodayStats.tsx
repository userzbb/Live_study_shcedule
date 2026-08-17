'use client'
import type { TodayStats as Stats } from '@/lib/types'

function fmtMin(m: number): string {
  if (m < 60) return m + '分'
  const h = Math.floor(m / 60)
  const mm = m % 60
  return mm ? h + '时' + mm + '分' : h + '时'
}

/** 今日统计：计划 / 实际 / 完成-学习项 */
export function TodayStats({ stats }: { stats: Stats | null }) {
  return (
    <section className="rounded-xl border border-black/10 bg-black/[0.03] px-3 py-2.5 dark:border-white/10 dark:bg-white/5">
      <div className="mb-1.5 text-[10px] tracking-[0.2em] uppercase opacity-50">今日统计</div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-lg font-bold tabular-nums">{stats ? fmtMin(stats.planned_minutes) : '--'}</div>
          <div className="text-[10px] opacity-60">计划</div>
        </div>
        <div>
          <div className="text-lg font-bold tabular-nums">{stats ? fmtMin(stats.actual_minutes) : '--'}</div>
          <div className="text-[10px] opacity-60">实际</div>
        </div>
        <div>
          <div className="text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {stats ? stats.done_of_total : '--'}
          </div>
          <div className="text-[10px] opacity-60">完成/学习项</div>
        </div>
      </div>
    </section>
  )
}
