// 展示端纯逻辑（仅客户端安全依赖，禁止 import 服务端模块）
import type { ScheduleItem } from '@/lib/types'

/** "HH:MM" → 当日分钟数（含秒的小数部分由调用方传入） */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** 是否休息类任务（分类名「休息」） */
export function isRest(item: ScheduleItem): boolean {
  return item.category?.name === '休息'
}

/** 当前时间窗口命中的任务（start <= now < end），无则 null */
export function currentTask(items: ScheduleItem[], nowMinutes: number): ScheduleItem | null {
  for (const it of items) {
    if (nowMinutes >= timeToMinutes(it.start_time) && nowMinutes < timeToMinutes(it.end_time)) return it
  }
  return null
}

/** 当前任务之后第一个非「休息」学习任务；当前为 null（未开始）时取第一个非休息项 */
export function nextStudyTask(items: ScheduleItem[], current: ScheduleItem | null): ScheduleItem | null {
  const startIdx = current ? items.indexOf(current) : -1
  for (let i = startIdx + 1; i < items.length; i++) {
    if (!isRest(items[i])) return items[i]
  }
  return null
}

/** 任务内进度 0..1（clamp） */
export function progressOf(item: ScheduleItem, nowMinutes: number): number {
  const s = timeToMinutes(item.start_time)
  const e = timeToMinutes(item.end_time)
  if (e <= s) return 0
  return Math.min(1, Math.max(0, (nowMinutes - s) / (e - s)))
}

/** 秒 → 倒计时文本（H:MM:SS / MM:SS） */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? h + ':' + p(m) + ':' + p(sec) : m + ':' + p(sec)
}
