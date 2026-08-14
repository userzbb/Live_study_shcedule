// 前后端共享类型

export interface Category {
  id: number
  name: string
  color: string
  icon: string
}

export type RecordStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'skipped'
  | 'partial'

export interface ScheduleItem {
  item_id: number
  start_time: string // "08:00"
  end_time: string // "10:30"
  task_name: string
  note: string
  category: Category | null
  status: RecordStatus
  actual_start: string | null
  actual_end: string | null
}

export interface ActiveTemplate {
  template: { id: number; name: string; description: string }
  date: string
  items: ScheduleItem[]
}

export interface TodayStats {
  date: string
  planned_minutes: number
  actual_minutes: number
  completed: number
  skipped: number
  in_progress: number
  study_total: number
  done_of_total: string
}

export interface NowInfo {
  iso: string
  date: string
  time: string
}

export interface TemplateSummary {
  id: number
  name: string
  description: string
  is_active: boolean
  item_count: number
}

export interface HistoryDay {
  date: string
  completed: number
  skipped: number
  total: number
}

export interface HistoryResponse {
  days: number
  records: HistoryDay[]
}
