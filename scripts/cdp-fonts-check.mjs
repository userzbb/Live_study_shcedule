// 检测字体是否真实可加载（document.fonts.check）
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
const e = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result?.result?.value }
const report = {}
// 等待所有字体加载完成
await e('document.fonts.ready.then(() => true)')
const fonts = ['"思源宋体 CN"', '"思源黑体"', '"Maple Mono Normal NL NF CN"', '"Noto Serif SC"']
for (const f of fonts) {
  report[f] = await e('document.fonts.check("16px ' + f + '")')
}
// 附加：实际渲染测量——用 canvas 对比不同字体宽度，确认真正加载而非回退
report.songWidth = await e('(function(){ const c=document.createElement("canvas").getContext("2d"); c.font="32px \"思源宋体 CN\""; return c.measureText("考研学习").width })()')
report.sansWidth = await e('(function(){ const c=document.createElement("canvas").getContext("2d"); c.font="32px \"思源黑体\""; return c.measureText("考研学习").width })()')
report.serifWidth = await e('(function(){ const c=document.createElement("canvas").getContext("2d"); c.font="32px serif"; return c.measureText("考研学习").width })()')
ws.close()
console.log(JSON.stringify(report, null, 2))
