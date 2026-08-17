// 展示端外观应用验证（持久化设置生效）
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TARGET = process.argv[2] || 'http://127.0.0.1:8854/display'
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
await send('Page.navigate', { url: TARGET })
await sleep(6000)
const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
  return r.result?.result?.value
}
const report = {}
report.darkClass = await evalJs(`document.documentElement.classList.contains('dark')`)
report.panelWidth = await evalJs(`(() => { const p = document.querySelector('[class*="fixed inset-y-0 right-0"]'); return p ? getComputedStyle(p).width : null })()`)
report.panelBg = await evalJs(`(() => { const p = document.querySelector('[class*="fixed inset-y-0 right-0"]'); return p ? getComputedStyle(p).backgroundColor : null })()`)
report.clockColor = await evalJs(`(() => { const c = document.querySelector('[class*="text-5xl"]'); return c ? getComputedStyle(c).color : null })()`)
report.progressColor = await evalJs(`(() => { const c = document.querySelector('[style*="--accent"]'); return c ? getComputedStyle(c).getPropertyValue('--accent').trim() : null })()`)
ws.close()
console.log(JSON.stringify({ report, errors }, null, 2))
