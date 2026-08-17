// 无头浏览器驱动 admin 页面：等待就绪 + 收集错误 + 实测交互
// 用法: node scripts/cdp-admin-test.mjs <url> <debugPort>
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const TARGET_URL = process.argv[2] || 'http://127.0.0.1:8854/admin'
const DEBUG_PORT = process.argv[3] || '9222'
const HOST = new URL(TARGET_URL).host

const targets = await (await fetch('http://127.0.0.1:' + DEBUG_PORT + '/json/list')).json()
const page = targets.find((t) => t.type === 'page' && t.url.includes(HOST))
if (!page) throw new Error('未找到页面 target: ' + JSON.stringify(targets.map((t) => ({ type: t.type, url: t.url }))))

const ws = new WebSocket(page.webSocketDebuggerUrl)
const pending = new Map()
let msgId = 0
const errors = []
const consoleLogs = []
const badResources = []
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++msgId
    pending.set(id, resolve)
    ws.send(JSON.stringify({ id, method, params }))
  })
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m)
    pending.delete(m.id)
    return
  }
  if (m.method === 'Runtime.exceptionThrown') {
    errors.push('EXCEPTION: ' + JSON.stringify(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text))
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    consoleLogs.push('CONSOLE.ERROR: ' + (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' '))
  }
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
    consoleLogs.push('LOG.ERROR: ' + m.params.entry.text)
  }
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) {
    badResources.push(m.params.response.status + ' ' + m.params.response.url)
  }
}
await new Promise((resolve) => (ws.onopen = resolve))
await send('Runtime.enable')
await send('Log.enable')
await send('Page.enable')
await send('Network.enable')
await send('Page.reload', { ignoreCache: true })

let tabsReady = false
for (let i = 0; i < 60; i++) {
  await sleep(1000)
  const r = await send('Runtime.evaluate', { expression: `document.querySelectorAll('[role="tab"]').length > 0 && document.querySelectorAll('[data-slot="button"]').length > 0`, returnByValue: true })
  if (r.result?.result?.value === true) { tabsReady = true; break }
}
await sleep(1000)

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
  return r.result?.result?.value
}

const report = {}
report.tabsReady = tabsReady
report.tabCount = await evalJs(`document.querySelectorAll('[role="tab"]').length`)
report.visibleText = await evalJs(`document.body.innerText.slice(0, 300)`)

for (let attempt = 0; attempt < 4; attempt++) {
  await evalJs(`(() => {
    const t = [...document.querySelectorAll('[role="tab"]')].find((x) => x.textContent.includes('模板'))
    if (t) t.click()
    return !!t
  })()`)
  await sleep(2000)
  report.afterTemplatesClick = await evalJs(`document.body.innerText.includes("模板列表")`)
  if (report.afterTemplatesClick) break
}
report.activeTabs = await evalJs(`[...document.querySelectorAll('[role="tab"]')].filter((x) => x.getAttribute('data-active') !== null).map((x) => x.textContent.trim()).join(',')`)

await evalJs(`(() => {
  const t = [...document.querySelectorAll('[role="tab"]')].find((x) => x.textContent.includes('今日'))
  if (t) t.click()
  return !!t
})()`)
await sleep(2000)
report.todayLoading = await evalJs(`document.body.innerText.includes("加载中")`)
report.todayButtons = await evalJs(`[...document.querySelectorAll('[data-slot="button"]')].map((b) => b.textContent.trim()).join(' | ')`)

ws.close()
console.log(JSON.stringify({ report, errors, consoleLogs: consoleLogs.slice(0, 8), badResources: badResources.slice(0, 8) }, null, 2))