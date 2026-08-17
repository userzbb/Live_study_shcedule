'use client'
import { cn } from '@/lib/utils'

/** 实时时钟（服务端校准后的时间） */
export function Clock({ time, className }: { time: Date | null; className?: string }) {
  const p = (n: number) => String(n).padStart(2, '0')
  if (!time) {
    return (
      <div className={cn('flex flex-col items-center gap-1', className)}>
        <div className="font-mono text-5xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--accent)' }}>--:--:--</div>
        <div className="text-xs opacity-70">同步中…</div>
      </div>
    )
  }
  const hh = p(time.getHours())
  const mm = p(time.getMinutes())
  const ss = p(time.getSeconds())
  const week = ['日', '一', '二', '三', '四', '五', '六'][time.getDay()]
  const dateStr = time.getFullYear() + '-' + p(time.getMonth() + 1) + '-' + p(time.getDate())
  return (
    <div className={cn('flex flex-col items-center gap-1', className)}>
      <div className="font-mono text-5xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--accent)' }}>
        {hh}
        <span className="animate-pulse">:</span>
        {mm}
        <span className="opacity-40">:</span>
        {ss}
      </div>
      <div className="text-xs opacity-70">
        星期{week} · {dateStr}
      </div>
    </div>
  )
}