'use client'
import type { ScheduleItem } from '@/lib/types'
import { cn } from '@/lib/utils'
import { isRest } from '@/lib/display-logic'

const GLYPH: Record<string, string> = {
  completed: '✓',
  in_progress: '▶',
  skipped: '–',
  pending: '·',
  partial: '·',
}

/** 作息列表：已完成划线 / 进行中 ▶ / 跳过 – / 当前高亮 */
export function ScheduleList({ items, currentId }: { items: ScheduleItem[]; currentId: number | null }) {
  if (items.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs opacity-60">
        该模板暂无时间槽
      </div>
    )
  }
  return (
    <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
      {items.map((it) => {
        const isCurrent = it.item_id === currentId
        const done = it.status === 'completed'
        const skipped = it.status === 'skipped'
        const inProg = it.status === 'in_progress'
        return (
          <div
            key={it.item_id}
            className={cn(
              'flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
              isCurrent ? 'bg-black/10 ring-1 ring-black/15 dark:bg-white/10 dark:ring-white/20' : '',
              done && 'opacity-55'
            )}
          >
            <span className="h-5 w-1 shrink-0 rounded-full" style={{ backgroundColor: it.category?.color ?? '#888888' }} />
            <span className="w-10 shrink-0 font-mono text-xs opacity-70 tabular-nums">{it.start_time}</span>
            <span
              className={cn(
                'min-w-0 flex-1 truncate',
                done && 'line-through',
                inProg && 'font-semibold'
              )}
            >
              {isRest(it) ? <span className="opacity-60">☕ </span> : null}
              {it.task_name}
            </span>
            <span
              className={cn(
                'w-4 shrink-0 text-right text-xs',
                done
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : skipped
                    ? 'opacity-50'
                    : inProg
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'opacity-40'
              )}
            >
              {GLYPH[it.status] ?? '·'}
            </span>
          </div>
        )
      })}
    </div>
  )
}
