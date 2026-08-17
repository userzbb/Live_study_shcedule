const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ts = await (await fetch('http://127.0.0.1:9223/json/list')).json()
const page = ts.find((t) => t.type === 'page')
if (!page) throw new Error('no page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
const pend = new Map(); let id = 0
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } }
await new Promise((r) => (ws.onopen = r))
await send('Runtime.enable')
await send('Page.navigate', { url: 'http://127.0.0.1:8854/display?theme=dark' })
await sleep(6000)
const e = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value }
const report = {}
report.imgCount = await e('document.querySelectorAll(".display-page img, .fixed img").length')
report.imgSrc = await e('(() => { const imgs = [...document.querySelectorAll("img")]; const i = imgs.find(x => x.src.includes("example")); return i ? i.src : null })()')
report.imgLoaded = await e('(() => { const i = [...document.querySelectorAll("img")].find(x => x.src.includes("example")); return i ? i.complete && i.naturalWidth > 0 : false })()')
report.imgRect = await e('(() => { const i = [...document.querySelectorAll("img")].find(x => x.src.includes("example")); if (!i) return null; const r = i.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) } })()')
report.panelHeight = await e('(() => { const p = document.querySelector("[class*=fixed]"); return p ? getComputedStyle(p).height : null })()')
report.hasText = await e('document.body.innerText.includes("图片占位")')
ws.close()
console.log(JSON.stringify(report, null, 2))
