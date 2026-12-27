// Ticket 24: Messung am Paket. Oberfläche über CDP (9335), Hauptprozess über den Inspector (9229).
// node m24.mjs <befehl> [arg]
//   main "<ausdruck>"     wertet im Hauptprozess aus (electron als `E`)
//   diag start|stop       Diagnose-Aufzeichnung über das Menü
//   new <n>               n-mal „Neue Session“, je Klick: Rahmen (new-frame) und Bild; danach zurück ins Raster
//   reopen <n>            n-mal: Umgebung schließen, von der Startseite öffnen, sofort die erste Kachel ins Vollbild; Zeit bis Bild
//   drag <s>              s Sekunden Fenstergröße ändern (60 Hz, über setBounds)
//   metrics               Prozesse und Speicher (app.getAppMetrics)
import { writeFileSync, appendFileSync } from 'node:fs'

const OUT = process.env.M24_LOG ?? 'm24-log.jsonl'
const log = (entry) => { const line = JSON.stringify({ at: new Date().toISOString(), ...entry }); appendFileSync(OUT, line + '\n'); console.log(line) }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function connect(url) {
  const ws = new WebSocket(url)
  await new Promise((done, fail) => { ws.onopen = done; ws.onerror = fail })
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } }
  const send = (method, params = {}) => new Promise((done) => { const n = ++id; pending.set(n, done); ws.send(JSON.stringify({ id: n, method, params })) })
  return {
    async evaluate(expression, timeout = 120_000) {
      const answer = await Promise.race([
        send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, includeCommandLineAPI: true }),
        pause(timeout).then(() => ({ error: { message: 'Zeitüberschreitung' } }))
      ])
      if (answer.error) throw new Error(answer.error.message)
      if (answer.result.exceptionDetails) throw new Error(answer.result.exceptionDetails.exception?.description ?? answer.result.exceptionDetails.text)
      return answer.result.result.value
    },
    close: () => ws.close()
  }
}

async function main() {
  const [target] = await (await fetch('http://127.0.0.1:9229/json/list')).json()
  return connect(target.webSocketDebuggerUrl)
}
const E = `process.mainModule.require('electron')`
const runMain = async (expression) => { const m = await main(); try { return await m.evaluate(expression) } finally { m.close() } }

async function pages() {
  return (await (await fetch('http://127.0.0.1:9335/json/list')).json()).filter((t) => t.type === 'page')
}
/** Das Fenster, in dem `probe` (ein Ausdruck) wahr ist. */
async function page(probe) {
  for (let i = 0; i < 200; i++) {
    for (const target of await pages()) {
      const view = await connect(target.webSocketDebuggerUrl).catch(() => null)
      if (!view) continue
      if (await view.evaluate(probe, 3000).catch(() => false)) return view
      view.close()
    }
    await pause(100)
  }
  throw new Error('Fenster fehlt')
}
const envPage = () => page(`[...document.querySelectorAll('button')].some((b) => b.textContent.trim().startsWith('Neue Session'))`)
const startPage = () => page(`document.querySelector('h1')?.textContent === 'Startseite'`)

const WAIT = `const wait = async (probe, ms = 90000) => { const end = performance.now() + ms; while (performance.now() < end) { const v = probe(); if (v) return v; await new Promise((r) => setTimeout(r, 15)) } return null };`

const [command, arg] = process.argv.slice(2)
if (command === 'main') console.log(JSON.stringify(await runMain(arg)))
else if (command === 'diag') {
  console.log(await runMain(`(${E}).Menu.getApplicationMenu().getMenuItemById('diagnostics-${arg}').click(), 'ok'`))
} else if (command === 'new') {
  for (let i = 0; i < Number(arg); i++) {
    const view = await envPage()
    const result = await view.evaluate(`(async () => { ${WAIT}
      let frame = null
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (entry.name === 'minimap.sessions.new-frame') frame = entry.duration
      })
      observer.observe({ type: 'measure' })
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Neue Session'))
      const t0 = performance.now()
      button.click()
      await wait(() => frame !== null, 10000)
      const shown = await wait(() => document.querySelector('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-screen'))
      const image = shown ? performance.now() - t0 : null
      observer.disconnect()
      const failed = document.querySelector('.fullscreen:not(.hidden) .failed')?.textContent ?? null
      const state = shown ? null : JSON.stringify({ fs: [...document.querySelectorAll('.fullscreen')].map((f) => f.className), hosts: [...document.querySelectorAll('.host')].map((h) => h.className) })
      return { frame, image, failed, state }
    })()`)
    log({ kind: 'new', run: i + 1, ...result })
    await view.evaluate(`document.querySelector('main button.back')?.click(), 1`)
    view.close()
    await pause(1500)
  }
} else if (command === 'reopen') {
  for (let i = 0; i < Number(arg); i++) {
    // Erst die Startseite: Schließt das letzte Fenster, endet die App unter Windows.
    await runMain(`(${E}).Menu.getApplicationMenu().items.find((i) => i.label === 'Datei').submenu.items.find((i) => i.label === 'Startseite').click(), 1`)
    await pause(1000)
    await runMain(`(${E}).BrowserWindow.getAllWindows().filter((w) => w.getTitle().replace(/^\\(\\d+\\) /, '').startsWith('test')).forEach((w) => w.close()), 1`)
    await pause(1500)
    const start = await startPage()
    await start.evaluate(`(async () => { ${WAIT} await wait(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('test'))) })()`)
    const clicked = Date.now()
    await start.evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('test')).click(), 1`)
    start.close()
    const view = await envPage()
    const result = await view.evaluate(`(async () => { ${WAIT}
      const tile = await wait(() => document.querySelector('article.has-live button.open-session'))
      const t0 = performance.now()
      tile.click()
      const shown = await wait(() => document.querySelector('.fullscreen:not(.hidden) .host:not(.waiting) .xterm-screen'))
      const usable = shown ? performance.now() - t0 : null
      const tiles = document.querySelectorAll('article.has-live').length
      // Bis alle zehn ein Bild haben.
      await new Promise((r) => setTimeout(r, 0))
      return { usable, tiles }
    })()`)
    log({ kind: 'reopen', run: i + 1, sinceOpenClickMs: Date.now() - clicked, ...result })
    await view.evaluate(`document.querySelector('main button.back')?.click(), 1`)
    view.close()
    await pause(8000)
  }
} else if (command === 'drag') {
  const seconds = Number(arg)
  const result = await runMain(`(async () => {
    const w = (${E}).BrowserWindow.getAllWindows().find((w) => w.getTitle().replace(/^\\(\\d+\\) /, '').startsWith('test'))
    const b = w.getBounds()
    const end = Date.now() + ${seconds} * 1000
    let steps = 0
    while (Date.now() < end) {
      const k = Math.sin(steps / 20)
      w.setBounds({ ...b, width: Math.round(b.width - 200 + 150 * k), height: Math.round(b.height - 100 + 80 * k) })
      steps++
      await new Promise((r) => setTimeout(r, 16))
    }
    w.setBounds(b)
    return { steps }
  })()`)
  log({ kind: 'drag', seconds, ...result })
} else if (command === 'metrics') {
  const result = await runMain(`(${E}).app.getAppMetrics().map((m) => ({ type: m.type, name: m.name, serviceName: m.serviceName, pid: m.pid, mb: Math.round(m.memory.workingSetSize / 1024), privateMb: Math.round((m.memory.privateBytes ?? 0) / 1024) }))`)
  log({ kind: 'metrics', label: arg, processes: result })
} else {
  console.error('unbekannter Befehl')
  process.exit(2)
}
process.exit(0)
