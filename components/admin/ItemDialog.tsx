'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Category } from '@/lib/types'

export interface EditableItem {
  item_id: number
  start_time: string
  end_time: string
  task_name: string
  note: string
  category: Category | null
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  templateId: number
  categories: Category[]
  item: EditableItem | null // null = 新建
  onSaved: () => void | Promise<void>
}

function ItemForm({
  templateId,
  categories,
  item,
  onSaved,
  onClose,
}: {
  templateId: number
  categories: Category[]
  item: EditableItem | null
  onSaved: () => void | Promise<void>
  onClose: () => void
}) {
  // 表单状态在挂载时由 item 初始化；父组件用 key 控制重挂载（打开/切换编辑对象时重置）
  const [taskName, setTaskName] = useState(item?.task_name ?? '')
  const [categoryId, setCategoryId] = useState<number | null>(item?.category?.id ?? null)
  const [startTime, setStartTime] = useState(item?.start_time ?? '')
  const [endTime, setEndTime] = useState(item?.end_time ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!taskName.trim()) {
      setError('任务名称不能为空')
      return
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) {
      setError('时间格式需为 HH:MM')
      return
    }
    if (startTime >= endTime) {
      setError('结束时间必须晚于开始时间')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload = {
        category_id: categoryId,
        start_time: startTime,
        end_time: endTime,
        task_name: taskName.trim(),
        note: note.trim(),
      }
      const res = item
        ? await fetch('/api/items/' + item.item_id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ template_id: templateId, ...payload }),
          })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      onClose()
      await onSaved()
    } catch (e) {
      setError('保存失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{item ? '编辑时间槽' : '新增时间槽'}</DialogTitle>
        <DialogDescription>任务名称、分类、起止时间（HH:MM）。</DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="item-task">任务名称</Label>
          <Input
            id="item-task"
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            placeholder="如：数学（上午场）"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>分类</Label>
          <Select
            value={String(categoryId ?? '')}
            onValueChange={(v) => setCategoryId(v == null || v === '' ? null : Number(v))}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">无分类</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.icon ? c.icon + ' ' : ''}
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="item-start">开始时间</Label>
            <Input id="item-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="item-end">结束时间</Label>
            <Input id="item-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="item-note">备注（可选）</Label>
          <Input id="item-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="补充说明" />
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={saving}>
          取消
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? '保存中…' : '保存'}
        </Button>
      </DialogFooter>
    </>
  )
}

/** 时间槽新增/编辑 Dialog：打开或切换编辑对象时用 key 重挂载表单以重置状态 */
export function ItemDialog({ open, onOpenChange, templateId, categories, item, onSaved }: Props) {
  const [openSeq, setOpenSeq] = useState(0)

  const handleOpenChange = (next: boolean) => {
    if (next && !open) setOpenSeq((s) => s + 1)
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <ItemForm
          key={String(item?.item_id ?? 'new') + ':' + openSeq}
          templateId={templateId}
          categories={categories}
          item={item}
          onSaved={onSaved}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
