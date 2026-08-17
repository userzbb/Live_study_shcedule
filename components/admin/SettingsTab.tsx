'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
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
import type { Category, DisplaySettings } from '@/lib/types'

export function SettingsTab() {
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<number | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState('#4A90D9')
  const [icon, setIcon] = useState('')
  const [saving, setSaving] = useState(false)

  // 展示端外观设置
  const [theme, setTheme] = useState<'light' | 'dark'>('dark')
  const [panel, setPanel] = useState<DisplaySettings['panel']>('solid')
  const [accent, setAccent] = useState('#4A90D9')
  const [width, setWidth] = useState(310)
  const [height, setHeight] = useState(0)
  const [bottomImage, setBottomImage] = useState('')
  const [savingDisplay, setSavingDisplay] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)

  const PRESET_ACCENTS = ['#4A90D9', '#50B86E', '#D94A4A', '#9B59B6', '#D9A74A', '#E67E22', '#1ABC9C', '#E74C3C']

  const refresh = useCallback(async () => {
    const res = await fetch('/api/categories')
    if (res.ok) setCategories(((await res.json()) as { categories: Category[] }).categories)
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => {
      void refresh()
      fetch('/api/settings')
        .then((r) => r.json())
        .then((b) => {
          const s = (b as { settings: DisplaySettings }).settings
          setTheme(s.theme)
          setPanel(s.panel)
          setAccent(s.accent)
          setWidth(s.width)
          setHeight(s.height)
          setBottomImage(s.bottomImage)
        })
        .catch(() => {})
    }, 0)
    return () => window.clearTimeout(t)
  }, [refresh])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setColor('#4A90D9')
    setIcon('')
    setDialogOpen(true)
  }

  const openEdit = (c: Category) => {
    setEditing(c)
    setName(c.name)
    setColor(c.color)
    setIcon(c.icon)
    setDialogOpen(true)
  }

  const save = async () => {
    if (!name.trim()) {
      setError('分类名称不能为空')
      return
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
      setError('颜色需为 #RRGGBB 格式')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload = { name: name.trim(), color, icon: icon.trim() }
      const res = editing
        ? await fetch('/api/categories/' + editing.id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/categories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      setDialogOpen(false)
      await refresh()
    } catch (e) {
      setError('保存失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setSaving(false)
    }
  }

  const saveDisplaySettings = async () => {
    setSavingDisplay(true)
    setError(null)
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme, panel, accent, width, height, bottomImage }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: string; settings?: DisplaySettings }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      setSavedFlash(true)
      window.setTimeout(() => setSavedFlash(false), 2000)
    } catch (e) {
      setError('保存失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setSavingDisplay(false)
    }
  }

  const remove = async (c: Category) => {
    if (!window.confirm('确定删除分类「' + c.name + '」？关联时间槽的分类将变为「无分类」。')) return
    setBusy(c.id)
    try {
      const res = await fetch('/api/categories/' + c.id, { method: 'DELETE' })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error ?? 'HTTP ' + res.status)
      await refresh()
    } catch (e) {
      setError('删除失败：' + (e instanceof Error ? e.message : String(e)))
    } finally {
      setBusy(null)
    }
  }

  const WIDTH_PRESETS = [260, 310, 360, 420]
  const PANEL_OPTIONS: { value: DisplaySettings['panel']; label: string; tip: string }[] = [
    { value: 'solid', label: '实心', tip: '最清晰' },
    { value: 'translucent', label: '半透明', tip: '带模糊' },
    { value: 'transparent', label: '透明', tip: '仅文字' },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* 展示端外观 */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">展示端外观</h2>
          <div className="flex items-center gap-2">
            {savedFlash ? <span className="text-sm text-emerald-600 dark:text-emerald-400">已保存 ✓</span> : null}
            <Button onClick={saveDisplaySettings} disabled={savingDisplay} size="sm">
              {savingDisplay ? '保存中…' : '保存外观'}
            </Button>
          </div>
        </div>

        <div className="grid gap-4 rounded-xl border p-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label>主题</Label>
            <div className="flex gap-2">
              {(['dark', 'light'] as const).map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={theme === t ? 'default' : 'outline'}
                  onClick={() => setTheme(t)}
                >
                  {t === 'dark' ? '深色' : '浅色'}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>面板背景</Label>
            <div className="flex gap-2">
              {PANEL_OPTIONS.map((o) => (
                <Button
                  key={o.value}
                  size="sm"
                  variant={panel === o.value ? 'default' : 'outline'}
                  onClick={() => setPanel(o.value)}
                  title={o.tip}
                >
                  {o.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {PANEL_OPTIONS.find((o) => o.value === panel)?.tip}；直播画面亮时建议用「实心」
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>强调色（时钟 / 进度条 / 倒计时）</Label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_ACCENTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  onClick={() => setAccent(c)}
                  className={
                    'size-7 rounded-full border-2 transition-transform hover:scale-110 ' +
                    (accent.toLowerCase() === c.toLowerCase() ? 'border-foreground' : 'border-transparent')
                  }
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="size-8 cursor-pointer rounded-md border bg-transparent p-0.5"
                title="自定义颜色"
              />
              <span className="font-mono text-xs text-muted-foreground">{accent}</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>面板宽度（px，默认 310）</Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={240}
                max={1000}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value) || 310)}
                className="w-28"
              />
              <div className="flex gap-1.5">
                {WIDTH_PRESETS.map((w) => (
                  <Button key={w} size="sm" variant={width === w ? 'default' : 'outline'} onClick={() => setWidth(w)}>
                    {w}
                  </Button>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              修改后在 OBS 把浏览器源宽度设成对应值（或直接用整画布，面板贴右）
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>面板高度</Label>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={height === 0 ? 'default' : 'outline'}
                onClick={() => setHeight(0)}
                title="跟随 OBS 源高度（全高）"
              >
                全高
              </Button>
              <Input
                type="number"
                min={400}
                max={2000}
                value={height === 0 ? '' : height}
                placeholder="全高"
                onChange={(e) => setHeight(Number(e.target.value) || 0)}
                className="w-28"
              />
              <div className="flex gap-1.5">
                {[1080, 1440].map((h) => (
                  <Button key={h} size="sm" variant={height === h ? 'default' : 'outline'} onClick={() => setHeight(h)}>
                    {h}
                  </Button>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              默认「全高」= 跟随 OBS 源高度（你当前为 1440px）；固定高度时面板贴顶部
            </p>
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-2">
            <Label>底部图片（独立图片页 /display-bg 使用）</Label>
            <Input
              value={bottomImage}
              onChange={(e) => setBottomImage(e.target.value)}
              placeholder="图床 URL 或 /images/xxx.png（留空不显示）"
            />
            {bottomImage ? (
              <div className="mt-1 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bottomImage} alt="预览" className="h-16 w-28 rounded-md border object-cover" />
                <span className="text-xs text-muted-foreground">
                  预览 · OBS 添加第二个浏览器源指向 <code>/display-bg</code>（如 310x520 放画布底部），改图 ≤30s 生效
                </span>
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">
              二次元图片可存到任意图床后粘贴 URL，或放进项目的 <code>public/images/</code> 用本地路径（离线可用）。示例：<code>/images/example.svg</code>
            </p>
          </div>
        </div>
      </section>

      {/* 分类设置 */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">分类设置</h2>
        <Button onClick={openCreate}>＋ 新建分类</Button>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-2 md:grid-cols-2">
        {categories.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <span className="size-5 shrink-0 rounded-full border" style={{ backgroundColor: c.color }} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">
                {c.icon ? c.icon + ' ' : ''}
                {c.name}
              </div>
              <div className="font-mono text-xs text-muted-foreground">{c.color}</div>
            </div>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => openEdit(c)} disabled={busy === c.id}>
                编辑
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(c)} disabled={busy === c.id}>
                删除
              </Button>
            </div>
          </div>
        ))}
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">还没有分类，点击右上角新建。</p>
        ) : null}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? '编辑分类' : '新建分类'}</DialogTitle>
            <DialogDescription>名称、颜色（#RRGGBB）与可选图标 emoji。</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cat-name">名称</Label>
              <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="如：数学" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-color">颜色</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="cat-color"
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="size-9 cursor-pointer rounded-md border bg-transparent p-0.5"
                  />
                  <span className="font-mono text-xs text-muted-foreground">{color}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-icon">图标（可选）</Label>
                <Input id="cat-icon" value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="📐" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              取消
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? '保存中…' : '保存'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </section>
    </div>
  )
}