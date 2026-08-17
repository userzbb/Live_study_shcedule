import { redirect } from 'next/navigation'

// 首页默认跳转展示端（OBS 浏览器源）；管理端入口在 /admin
export default function Home() {
  redirect('/display?theme=dark')
}
