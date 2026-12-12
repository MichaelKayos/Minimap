// Messung für .scratch/terminal (Ticket 51): Dauerlast. Was geschieht, wenn die
// Ausgabe der PTYs dauernd schneller kommt, als die Oberfläche sie malt?
//
// Baut die Kette der App nach, ohne Produktcode zu ändern: node-pty →
// `outputBatcher` (5 ms, wie `unixPty`) → IPC (`webContents.send`) → xterm.js
// in einem sichtbaren Fenster, je Session ein Terminal, `terminal.write(data)`
// ohne Rückruf (wie `TerminalPane.vue`). Jede PTY führt `yes` mit farbigen Zeilen
// aus und schreibt so schnell, wie die PTY annimmt.
//
// Je Sekunde: Speicher des Hauptprozesses (RSS) und der Oberfläche (Arbeitssatz),
// Verzögerung des Hauptprozesses (Event-Loop), Verzögerung der Eingabe (Ping vom
// Hauptprozess durch die Warteschlange der Oberfläche und zurück), Bytes gesendet,
// empfangen und von xterm verarbeitet. Am Ende wird die Last angehalten und
// gewartet, bis xterm alles verarbeitet hat; Bytes, die nie ankommen, sind
// verworfen (xterm wirft bei mehr als 50 MB Warteschlange Daten weg und meldet es).
// Nicht gemessen: WebGL-Renderer (unter Xvfb nur Software), Claude Code selbst.
//
// Aufruf (Linux, ohne Display über Xvfb):
//   xvfb-run -a npx electron scripts/measure/measure-load.mjs [Sessions] [Sekunden] [MB/s je Session]
// Standard: 1 Session, 10 Sekunden, ohne Obergrenze der Rate. Höchstens 10 Sessions, höchstens 60 Sekunden.
import { app, BrowserWindow, ipcMain } from 'electron'
import { createRequire } from 'node:module'
import { loadavg, totalmem, freemem } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { OUTPUT_BATCH_MS, outputBatcher } from '../../src/shared/terminal/terminal-output.ts'

const root = join(import.meta.dirname, '..', '..')
const require = createRequire(join(root, 'package.json'))
const pty = require('node-pty')

const argvNumbers = process.argv
  .slice(2)
  .filter((a) => /^\d+$/.test(a))
  .map(Number)
const N = Math.min(10, Math.max(1, argvNumbers[0] ?? 1))
const SECONDS = Math.min(60, Math.max(3, argvNumbers[1] ?? 10))
/** MB/s je Session; 0 heißt: so schnell wie möglich. */
const RATE = Math.max(0, argvNumbers[2] ?? 0)

const LINE =
  '\x1b[32mINFO\x1b[0m \x1b[1mAusgabe\x1b[0m der Dauerlast: eine Zeile mit Farben und etwas Text, damit xterm sie lesen muss'
const mb = (bytes) => Math.round((bytes / 1024 / 1024) * 10) / 10

const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(join(root, 'node_modules/@xterm/xterm/css/xterm.css'))}">
<style>body{margin:0;display:grid;grid-template-columns:repeat(5,1fr);height:100vh;background:#000}.t{overflow:hidden;min-width:0}</style>
<body><script>
const { ipcRenderer } = require('electron')
const { Terminal } = require(${JSON.stringify(join(root, 'node_modules/@xterm/xterm/lib/xterm.js'))})
const terms = new Map()
const stat = { received: 0, parsed: 0, errors: 0 }
ipcRenderer.on('setup', (_e, n) => {
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div'); el.className = 't'; document.body.append(el)
    const term = new Terminal({ cols: 80, rows: n > 5 ? 20 : 40, scrollback: 5000 })
    term.open(el); terms.set(i, term)
  }
  ipcRenderer.send('ready')
})
ipcRenderer.on('data', (_e, id, data) => {
  stat.received += data.length
  // Wie TerminalPane.vue: ohne Rückruf-Fluss; der Rückruf hier nur zum Zählen.
  terms.get(id).write(data, () => { stat.parsed += data.length })
})
ipcRenderer.on('ping', (_e, t) => ipcRenderer.send('pong', t))
ipcRenderer.on('stat', () => ipcRenderer.send('stat', { ...stat, mem: performance.memory?.usedJSHeapSize ?? 0 }))
</script>`

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const percentile = (values, p) => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]
}

app.commandLine.appendSwitch('no-sandbox')
app.commandLine.appendSwitch('disable-gpu')
// Kein Top-Level-await: Electron startet sonst `ready` nie (ESM im Hauptprozess).
async function main() {
  await app.whenReady()
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    show: true,
    webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false }
  })
  let discardedMessages = 0
  win.webContents.on('console-message', (event) => {
    if (/discard/i.test(String(event.message))) discardedMessages++
  })
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  const ready = new Promise((done) => ipcMain.once('ready', done))
  win.webContents.send('setup', N)
  await ready

  let sent = 0
  // Ohne Rate: `yes`, so schnell wie die PTY annimmt. Mit Rate (MB/s je Session): Electron als Node, alle 10 ms ein Stück.
  const perTick = Math.round((RATE * 1024 * 1024) / 100)
  const writer = `const l=${JSON.stringify(LINE + '\\n')};const c=l.repeat(Math.ceil(${perTick}/l.length));setInterval(()=>process.stdout.write(c),10)`
  const command = RATE
    ? { file: process.execPath, args: ['-e', writer], env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }
    : { file: '/bin/sh', args: ['-c', `exec yes '${LINE}'`], env: process.env }
  const procs = []
  const alive = new Set()
  for (let id = 0; id < N; id++) {
    const proc = pty.spawn(command.file, command.args, { name: 'xterm-256color', cols: 80, rows: 40, env: command.env })
    const batch = outputBatcher((text) => {
      sent += text.length
      if (!win.isDestroyed()) win.webContents.send('data', id, text)
    }, OUTPUT_BATCH_MS)
    proc.onData((text) => batch.push(text))
    proc.onExit(() => {
      alive.delete(id)
      batch.end()
    })
    alive.add(id)
    procs.push(proc)
  }

  const latencies = []
  ipcMain.on('pong', (_e, t) => latencies.push(performance.now() - t))
  let lagMax = 0
  let last = performance.now()
  const lagTimer = setInterval(() => {
    const now = performance.now()
    lagMax = Math.max(lagMax, now - last - 20)
    last = now
  }, 20)
  const pingTimer = setInterval(() => win.webContents.send('ping', performance.now()), 100)

  const metrics = () => {
    const all = app.getAppMetrics()
    const kb = (type) => all.filter((m) => m.type === type).reduce((sum, m) => sum + m.memory.workingSetSize, 0)
    return { main: process.memoryUsage().rss, renderer: kb('Tab') * 1024, gpu: kb('GPU') * 1024 }
  }
  const askStat = () =>
    new Promise((done) => {
      ipcMain.once('stat', (_e, value) => done(value))
      win.webContents.send('stat')
    })

  console.log(
    `Last der Maschine vorher: ${loadavg()
      .map((v) => v.toFixed(2))
      .join(' ')}; frei ${mb(freemem())} von ${mb(totalmem())} MB`
  )
  console.log(
    `Sessions ${N}, ${SECONDS} s, ${RATE ? RATE + ' MB/s je Session' : 'ungebremst'}, Zeile ${LINE.length} Zeichen`
  )
  console.log('s   gesendet  empfangen  verarbeitet(MB)  Haupt-RSS  Oberfl.  Ping p95(ms)  Loop-Max(ms)')
  const rows = []
  for (let s = 1; s <= SECONDS; s++) {
    await sleep(1000)
    const stat = await askStat()
    const m = metrics()
    const p95 = Math.round(percentile(latencies.splice(0), 0.95))
    rows.push({ s, sent, ...stat, ...m, p95, lag: Math.round(lagMax) })
    console.log(
      `${String(s).padStart(2)}  ${String(mb(sent)).padStart(8)}  ${String(mb(stat.received)).padStart(9)}  ${String(mb(stat.parsed)).padStart(15)}  ${String(mb(m.main)).padStart(9)}  ${String(mb(m.renderer)).padStart(7)}  ${String(p95).padStart(12)}  ${String(Math.round(lagMax)).padStart(12)}`
    )
    lagMax = 0
  }

  // Last beenden, dann warten, bis xterm aufgeholt hat.
  for (const proc of procs) proc.kill()
  const stopped = performance.now()
  let final = await askStat()
  let still = 0
  while (performance.now() - stopped < 60_000) {
    await sleep(500)
    const next = await askStat()
    still = next.parsed === final.parsed ? still + 1 : 0
    final = next
    if (final.parsed >= final.received || still >= 4) break
  }
  const drainMs = Math.round(performance.now() - stopped)
  clearInterval(pingTimer)
  clearInterval(lagTimer)
  const peak = (key) => Math.max(...rows.map((r) => r[key]))
  console.log('--- Ergebnis ---')
  console.log(`gesendet ${mb(sent)} MB, empfangen ${mb(final.received)} MB, verarbeitet ${mb(final.parsed)} MB`)
  console.log(
    `verworfen (empfangen minus verarbeitet nach Aufholen): ${mb(final.received - final.parsed)} MB; Meldungen "discard": ${discardedMessages}`
  )
  console.log(`Aufholzeit nach Ende der Last: ${drainMs} ms`)
  console.log(`Spitze Haupt-RSS ${mb(peak('main'))} MB, Oberfläche ${mb(peak('renderer'))} MB`)
  console.log(`Ping p95 je Sekunde: max ${peak('p95')} ms; Loop-Verzögerung Haupt: max ${peak('lag')} ms`)
  console.log(
    `Rückstand Oberfläche (empfangen minus verarbeitet) Spitze: ${mb(Math.max(...rows.map((r) => r.received - r.parsed)))} MB; Rückstand gesendet minus empfangen Spitze: ${mb(Math.max(...rows.map((r) => r.sent - r.received)))} MB`
  )
  console.log(
    `Last der Maschine nachher: ${loadavg()
      .map((v) => v.toFixed(2))
      .join(' ')}`
  )
  app.exit(0)
}
main().catch((error) => {
  console.error(error)
  app.exit(1)
})
