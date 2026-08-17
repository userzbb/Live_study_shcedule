// 模板折叠/展开 + 重命名 浏览器实测
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TARGET = process.argv[2] || 'http://127.0.0.1:8854/admin'
const PORT = process.argv[3] || '9223'
const HOST = new URL(TARGET).host
const targets = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json()
const page = targets.find((t) => t.type === 'page' && t.url.includes(HOST))
if (!page) throw new Error('未找到页面 target')
const ws = new WebSocket(page.webSocketDebuggerUrl)
const pending = new Map()
let msgId = 0
const errors = []
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++msgId
  pending.set(id, resolve)
  ws.send(JSON.stringify({ id, method, params }))
})
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return }
  if (m.method === 'Runtime.exceptionThrown') {
    errors.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text))
  }
}
await new Promise((resolve) => (ws.onopen = resolve))
await send('Runtime.enable')
await send('Page.enable')
await send('Page.reload', { ignoreCache: true })
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
  return r.result?.result?.value
}
// 等待水合完成
for (let i = 0; i < 40; i++) {
  await sleep(1000)
  const ready = await evalJs(`document.querySelectorAll('[role="tab"]').length > 0 && document.querySelectorAll('[data-slot="button"]').length > 0`)
  if (ready) break
}
// 切到模板页签（带重试）
let switched = false
for (let i = 0; i < 4; i++) {
  await evalJs(`(() => { const t = [...document.querySelectorAll('[role="tab"]')].find((x) => x.textContent.includes('模板')); t?.click(); return !!t })()`)
  await sleep(1500)
  switched = await evalJs(`document.body.innerText.includes('模板列表')`)
  if (switched) break
}
const report = { switched }
report.hasTemplateCard = await evalJs(`document.body.innerText.includes('考研日常 v1')`)
report.expandBtnExists = await evalJs(`document.querySelector('[aria-label="展开"]') !== null`)
// 展开
await evalJs(`document.querySelector('[aria-label="展开"]')?.click()`)
await sleep(2500)
report.expandedShowsItems = await evalJs(`document.body.innerText.includes('新增时间槽') && document.body.innerText.includes('英语单词')`)
report.collapseBtnExists = await evalJs(`document.querySelector('[aria-label="折叠"]') !== null`)
// 折叠
await evalJs(`document.querySelector('[aria-label="折叠"]')?.click()`)
await sleep(1000)
report.collapsedHidesItems = await evalJs(`!document.body.innerText.includes('新增时间槽')`)
// 重命名 -> 测试名 -> 改回
await evalJs(`(() => { const b = [...document.querySelectorAll('[data-slot="button"]')].find((x) => x.textContent.includes('重命名')); b?.click(); return !!b })()`)
await sleep(1200)
report.renameDialogOpen = await evalJs(`document.body.innerText.includes('重命名模板')`)
await evalJs(`(() => { const i = document.querySelector('#rename-name'); if (i) { const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(i, '考研日常 v1'); i.dispatchEvent(new Event('input', { bubbles: true })); } })()`)
await evalJs(`(() => { const b = [...document.querySelectorAll('[data-slot="button"]')].find((x) => x.textContent.trim() === '保存'); b?.click(); return !!b })()`)
await sleep(2000)
report.renamedOk = await evalJs(`document.body.innerText.includes('考研日常 v1')`)
ws.close()
console.log(JSON.stringify({ report, errors }, null, 2))
