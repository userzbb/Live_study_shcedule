// 字体验证：body=宋体 h1=黑体 时钟=Maple Mono
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ts = await (await fetch('http://127.0.0.1:9223/json/list')).json()
const page = ts.find((t) => t.type === 'page')
if (!page) throw new Error('no page target')
const ws = new WebSocket(page.webSocketDebuggerUrl)
const pend = new Map()
let id = 0
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } }
await new Promise((r) => (ws.onopen = r))
await send('Runtime.enable')
await send('Page.navigate', { url: 'http://127.0.0.1:8854/display?theme=dark' })
await sleep(6000)
const e = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result?.result?.value }
const report = {}
report.bodyFont = await e('getComputedStyle(document.body).fontFamily')
report.h1Font = await e('getComputedStyle(document.querySelector("h1")).fontFamily')
report.clockFont = await e('getComputedStyle(document.querySelector("[class*=text-5xl]")).fontFamily')
ws.close()
console.log(JSON.stringify(report, null, 2))
