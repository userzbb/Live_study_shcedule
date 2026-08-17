'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronDownIcon, ChevronRightIcon, PencilIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ItemDialog, type EditableItem } from '@/components/admin/ItemDialog'
import type { Category, TemplateSummary } from '@/lib/types'

interface TemplateDetail {
  template: { id: number; name: string; description: string }
  items: EditableItem[]
}

export function TemplatesTab() {
  const [templates, setTemplates] = useState<TemplateSummary[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [details, setDetails] = useState<Record<number, TemplateDetail>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  // 新建模板 Dialog
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [copyActive, setCopyActive] = useState(false)
  const [creating, setCreating] = useState(false)

  // 重命名 Dialog（复用新建模板的表单结构）
  const [renameTarget, setRenameTarget] = useState<TemplateSummary | null>(null)
  const [renameName, setRenameName] = useState('')
  const [renameDesc, setRenameDesc] = useState('')
  const [renaming, setRenaming] = useState(false)

  // 时间槽 Dialog
  const [itemDialogOpen, setItemDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<EditableItem | null>(null)

  const refreshTemplates = useCallback(async () => {
    const res = await fetch('/api/templates')
    if (res.ok) setTemplates(((await res.json()) as { templates: TemplateSummary[] }).templates)
  }, [])

  const loadDetail = useCallback(async (id: number) => {
    const res = await fetch('/api/templates/' + id)
    if (res.ok) {
      const d = (await res.json()) as TemplateDetail
      setDetails((prev) => ({ ...prev, [id]: d }))
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void refreshTemplates()
      fetch('/api/categories')
        .then((r) => r.json())
        .then((b) => setCategories((b as { categories: Category[] }).categories))
        .catch(() => {})
    }, 0)
    return () => window.clearTimeout(t)
  }, [refreshTemplates])

  // 展开时加载/刷新详情
  const toggleExpand = (id: number) => {
    setExpandedId((prev) => {
      const next = prev === id ? null : id
      if (next != null) void loadDetail(next)
      return next
    })
  }

  const activate = async (id: number) => {
    setBusy(id)
    try {
      const res = await fetch('/api/templates/' + id + '/activate', { method: 'POST' })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      await refreshTemplates()
    } catch (e) {
      setError('激活失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setBusy(null)
    }
  }

  const removeTemplate = async (id: number, name: string) => {
    if (!window.confirm('确定删除模板「' + name + '」？（时间槽一并删除，历史记录保留）')) return
    setBusy(id)
    try {
      const res = await fetch('/api/templates/' + id, { method: 'DELETE' })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      if (expandedId === id) setExpandedId(null)
      setDetails((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      await refreshTemplates()
    } catch (e) {
      setError('删除失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setBusy(null)
    }
  }

  const createTemplate = async () => {
    if (!newName.trim()) {
      setError('模板名称不能为空')
      return
    }
    setCreating(true)
    setError(null)
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim(), copy_from_active: copyActive }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: string; id?: number }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      setCreateOpen(false)
      setNewName('')
      setNewDesc('')
      setCopyActive(false)
      await refreshTemplates()
      if (body.id != null) {
        setExpandedId(body.id)
        void loadDetail(body.id)
      }
    } catch (e) {
      setError('创建失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setCreating(false)
    }
  }

  const openRename = (t: TemplateSummary) => {
    setRenameTarget(t)
    setRenameName(t.name)
    setRenameDesc(t.description)
    setError(null)
  }

  const saveRename = async () => {
    if (!renameTarget) return
    if (!renameName.trim()) {
      setError('模板名称不能为空')
      return
    }
    setRenaming(true)
    setError(null)
    try {
      const res = await fetch('/api/templates/' + renameTarget.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: renameName.trim(), description: renameDesc.trim() }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      setRenameTarget(null)
      await refreshTemplates()
      void loadDetail(renameTarget.id)
    } catch (e) {
      setError('保存失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setRenaming(false)
    }
  }

  const openCreateItem = () => {
    setEditingItem(null)
    setItemDialogOpen(true)
  }

  const openEditItem = (item: EditableItem) => {
    setEditingItem(item)
    setItemDialogOpen(true)
  }

  const removeItem = async (item: EditableItem) => {
    if (!window.confirm('确定删除时间槽「' + item.task_name + '」？')) return
    setBusy(item.item_id)
    try {
      const res = await fetch('/api/items/' + item.item_id, { method: 'DELETE' })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      if (expandedId != null) await loadDetail(expandedId)
      await refreshTemplates()
    } catch (e) {
      setError('删除失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">模板列表</h2>
        <Button onClick={() => setCreateOpen(true)}>＋ 新建模板</Button>
      </div>

      <div className="flex flex-col gap-2">
        {templates.map((t) => {
          const expanded = expandedId === t.id
          const detail = details[t.id]
          return (
            <div key={t.id} className={'rounded-xl border transition-colors ' + (expanded ? 'border-ring bg-muted/40' : '')}>
              {/* 模板头：折叠按钮 + 名称 + 操作 */}
              <div className="flex flex-wrap items-center gap-2 p-3">
                <button
                  type="button"
                  aria-label={expanded ? '折叠' : '展开'}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  onClick={() => toggleExpand(t.id)}
                >
                  {expanded ? <ChevronDownIcon className="size-4" /> : <ChevronRightIcon className="size-4" />}
                </button>

                <div className="min-w-0 flex-1 cursor-pointer select-none" onClick={() => toggleExpand(t.id)}>
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{t.name}</span>
                    {t.is_active ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">激活中</Badge>
                    ) : null}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted-foreground">
                    {t.description || '（无描述）'} · {t.item_count} 个时间槽
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => openRename(t)} disabled={busy === t.id}>
                    <PencilIcon />
                    重命名
                  </Button>
                  {!t.is_active ? (
                    <Button size="sm" variant="outline" onClick={() => activate(t.id)} disabled={busy === t.id}>
                      激活
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeTemplate(t.id, t.name)}
                    disabled={busy === t.id || t.is_active}
                    title={t.is_active ? '激活中的模板不可删除' : '删除模板'}
                  >
                    删除
                  </Button>
                </div>
              </div>

              {/* 展开区：时间槽列表 */}
              {expanded ? (
                <div className="border-t p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">
                      时间槽（{detail ? detail.items.length : t.item_count}）
                    </span>
                    <Button size="sm" onClick={openCreateItem}>
                      ＋ 新增时间槽
                    </Button>
                  </div>

                  {!detail ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">加载中…</p>
                  ) : detail.items.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">该模板暂无时间槽。</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {detail.items.map((it) => (
                        <div key={it.item_id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-background p-3">
                          <span
                            className="h-8 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: it.category?.color ?? '#888888' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{it.task_name}</span>
                              {it.category ? (
                                <span className="shrink-0 text-xs text-muted-foreground">
                                  {it.category.icon} {it.category.name}
                                </span>
                              ) : null}
                            </div>
                            <div className="font-mono text-xs text-muted-foreground tabular-nums">
                              {it.start_time} – {it.end_time}
                              {it.note ? ' · ' + it.note : ''}
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => openEditItem(it)} disabled={busy === it.item_id}>
                              编辑
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => removeItem(it)} disabled={busy === it.item_id}>
                              删除
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )
        })}
        {templates.length === 0 ? (
          <p className="text-sm text-muted-foreground">还没有模板，点击右上角新建。</p>
        ) : null}
      </div>

      {/* 新建模板 Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建模板</DialogTitle>
            <DialogDescription>可复制当前激活模板的全部时间槽。</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tpl-name">模板名称</Label>
              <Input id="tpl-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="如：考研日常 v2" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tpl-desc">描述（可选）</Label>
              <Input id="tpl-desc" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="时间范围说明等" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={copyActive}
                onChange={(e) => setCopyActive(e.target.checked)}
                className="size-4 accent-foreground"
              />
              复制当前激活模板的时间槽
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
              取消
            </Button>
            <Button onClick={createTemplate} disabled={creating}>
              {creating ? '创建中…' : '创建'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 重命名 Dialog */}
      <Dialog open={renameTarget != null} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>重命名模板</DialogTitle>
            <DialogDescription>修改模板名称与描述。</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rename-name">模板名称</Label>
              <Input
                id="rename-name"
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                placeholder="如：考研日常 v2"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rename-desc">描述（可选）</Label>
              <Input
                id="rename-desc"
                value={renameDesc}
                onChange={(e) => setRenameDesc(e.target.value)}
                placeholder="时间范围说明等"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)} disabled={renaming}>
              取消
            </Button>
            <Button onClick={saveRename} disabled={renaming}>
              {renaming ? '保存中…' : '保存'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 时间槽 Dialog */}
      {expandedId != null ? (
        <ItemDialog
          open={itemDialogOpen}
          onOpenChange={setItemDialogOpen}
          templateId={expandedId}
          categories={categories}
          item={editingItem}
          onSaved={() => loadDetail(expandedId)}
        />
      ) : null}
    </div>
  )
}
