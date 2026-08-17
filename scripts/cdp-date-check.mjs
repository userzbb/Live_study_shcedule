const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ts = await (await fetch('http://127.0.0.1:9223/json/list')).json()
const page = ts.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
const pend = new Map(); let id = 0
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } }
await new Promise((r) => (ws.onopen = r))
await send('Runtime.enable')
await send('Page.navigate', { url: 'http://127.0.0.1:8854/display?theme=dark' })
await sleep(6000)
const e = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true }); return r.result?.result?.value }
const text = await e('document.body.innerText')
const dates = (text.match(/\d{4}-\d{2}-\d{2}/g) || [])
console.log(JSON.stringify({ dateCount: dates.length, dates, firstLines: text.split('\n').slice(0, 5) }, null, 2))
ws.close()
