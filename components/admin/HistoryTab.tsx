'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { HistoryDay } from '@/lib/types'

const DAY_OPTIONS = [
  { value: '7', label: '近 7 天' },
  { value: '30', label: '近 30 天' },
  { value: '90', label: '近 90 天' },
  { value: '365', label: '近 365 天' },
]

export function HistoryTab() {
  const [days, setDays] = useState('30')
  const [records, setRecords] = useState<HistoryDay[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (d: string) => {
    setLoading(true)
    try {
      const res = await fetch('/api/history?days=' + d)
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const body = (await res.json()) as { records: HistoryDay[] }
      setRecords(body.records)
      setError(null)
    } catch (e) {
      setError('加载失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void refresh(days)
    }, 0)
    return () => window.clearTimeout(t)
  }, [days, refresh])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">打卡历史</h2>
        <Select value={days} onValueChange={(v) => setDays(v ?? '30')}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DAY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>日期</TableHead>
              <TableHead className="text-center">完成</TableHead>
              <TableHead className="text-center">跳过</TableHead>
              <TableHead className="text-center">打卡总数</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                  加载中…
                </TableCell>
              </TableRow>
            ) : records.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                  该时间段内暂无打卡记录
                </TableCell>
              </TableRow>
            ) : (
              records.map((r) => (
                <TableRow key={r.date}>
                  <TableCell className="font-mono tabular-nums">{r.date}</TableCell>
                  <TableCell className="text-center text-emerald-600 tabular-nums dark:text-emerald-400">
                    {r.completed}
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground tabular-nums">{r.skipped}</TableCell>
                  <TableCell className="text-center tabular-nums">{r.total}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
