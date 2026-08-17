// 展示端容器验证：时钟走动 + 面板渲染 + 无错误
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TARGET = process.argv[2] || 'http://127.0.0.1:8855/display?theme=dark'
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

// 导航到 display 页
await send('Page.navigate', { url: TARGET })
await sleep(6000)
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
  return r.result?.result?.value
}
const report = {}
report.clockText1 = await evalJs(`document.body.innerText.match(/\d{2}:\d{2}:\d{2}/)?.[0] ?? 'none'`)
report.hasTitle = await evalJs(`document.body.innerText.includes('考研日常 v1')`)
report.hasSchedule = await evalJs(`document.querySelectorAll('[class*="rounded-lg"]').length > 0`)
await sleep(2000)
report.clockText2 = await evalJs(`document.body.innerText.match(/\d{2}:\d{2}:\d{2}/)?.[0] ?? 'none'`)
report.hasStats = await evalJs(`document.body.innerText.includes('今日统计')`)
report.bodyBg = await evalJs(`getComputedStyle(document.body).backgroundColor`)
ws.close()
console.log(JSON.stringify({ report, errors }, null, 2))
