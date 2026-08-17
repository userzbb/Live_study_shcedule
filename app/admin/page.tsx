'use client'

import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TodayTab } from '@/components/admin/TodayTab'
import { TemplatesTab } from '@/components/admin/TemplatesTab'
import { HistoryTab } from '@/components/admin/HistoryTab'
import { SettingsTab } from '@/components/admin/SettingsTab'

export default function AdminPage() {
  const [tab, setTab] = useState('today')

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">作息表管理</h1>
          <p className="text-sm text-muted-foreground">打卡 · 模板 · 历史 · 分类设置</p>
        </div>
        <a
          href="/display?theme=dark"
          target="_blank"
          rel="noreferrer"
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          打开展示端（OBS）↗
        </a>
      </header>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="w-fit">
          <TabsTrigger value="today">今日</TabsTrigger>
          <TabsTrigger value="templates">模板</TabsTrigger>
          <TabsTrigger value="history">历史</TabsTrigger>
          <TabsTrigger value="settings">设置</TabsTrigger>
        </TabsList>
        <TabsContent value="today" className="mt-4">
          <TodayTab onGoTemplates={() => setTab('templates')} />
        </TabsContent>
        <TabsContent value="templates" className="mt-4">
          <TemplatesTab />
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <HistoryTab />
        </TabsContent>
        <TabsContent value="settings" className="mt-4">
          <SettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
