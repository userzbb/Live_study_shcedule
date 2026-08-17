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
const e = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value }

// 1) /display 不应有图片
await send('Page.navigate', { url: 'http://127.0.0.1:8854/display?theme=dark' })
await sleep(5000)
const dispImg = await e('document.querySelectorAll("img").length')

// 2) /display-bg 应全屏显示 example 图
await send('Page.navigate', { url: 'http://127.0.0.1:8854/display-bg' })
await sleep(5000)
const report = { dispImgCount: dispImg }
report.bgImgSrc = await e('(() => { const i = document.querySelector("img"); return i ? i.src : null })()')
report.bgImgLoaded = await e('(() => { const i = document.querySelector("img"); return i ? i.complete && i.naturalWidth > 0 : false })()')
report.bgImgRect = await e('(() => { const i = document.querySelector("img"); if (!i) return null; const r = i.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } })()')
report.bgBodyTransparent = await e('getComputedStyle(document.body).backgroundColor')
ws.close()
console.log(JSON.stringify(report, null, 2))
