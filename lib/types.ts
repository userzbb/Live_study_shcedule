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
export interface DisplaySettings {
  /** 展示端主题 */
  theme: 'light' | 'dark'
  /** 面板背景：实心 / 半透明 / 透明 */
  panel: 'solid' | 'translucent' | 'transparent'
  /** 强调色 #RRGGBB（时钟/进度条/倒计时） */
  accent: string
  /** 面板宽度 px（OBS 展示端右侧列宽，默认 310） */
  width: number
  /** 面板高度 px；0 = 全高（跟随 OBS 源高度，默认） */
  height: number
  /** 底部图片 URL（图床或本地路径），供 /display-bg 独立图片页使用；空字符串 = 不显示 */
  bottomImage: string
}