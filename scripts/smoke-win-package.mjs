// Startet das gepackte Windows-Paket einmal wirklich (Q9, Architektur-Plan 6.5):
// frisches Profil, ein nachgebautes `claude` im PATH, eine Umgebung öffnen,
// ein Terminal anhängen, eine Zeile Ausgabe lesen, beenden, prüfen, dass kein
// Prozess bleibt.
//
// `node scripts/smoke-win-package.mjs [--break-terminal] [Ordner der entpackten App]`
//   --break-terminal  das nachgebaute `claude attach` endet sofort: Der Lauf muss scheitern.
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const args = process.argv.slice(2)
const breakTerminal = args.includes('--break-terminal')
const root = resolve(import.meta.dirname, '..')
const unpacked = resolve(args.find((arg) => !arg.startsWith('--')) ?? join(root, 'dist', 'win-unpacked'))
const exe = join(unpacked, 'Minimap.exe')
if (!existsSync(exe)) fail(`${exe} fehlt. Erst „npm run build:win“.`)

const PORT = 9347
/** Offene Verbindungen zu den Seiten, nach Ziel. */
const connections = new Map()
const LINE = 'Rauchzeichen aus dem Paket'
const work = mkdtempSync(join(tmpdir(), 'minimap-smoke-'))
const bin = join(work, 'bin')
const project = join(work, 'Projekt')
const profile = join(work, 'Profil')
const claudeHome = join(work, 'claude-home')
for (const dir of [bin, project, profile, claudeHome]) mkdirSync(dir, { recursive: true })
// Die Oberfläche öffnet nur Umgebungen aus der Liste; neue kommen sonst über den Dialog.
// Der echte Pfad (nicht die 8.3-Kurzform von %TEMP%) gilt auch für das nachgebaute `claude`: Sonst passt die Session nicht zur Umgebung.
const projectPath = realpathSync.native(project)
writeFileSync(join(profile, 'environments.json'), JSON.stringify([{ path: projectPath, openedAt: Date.now() }]))

// Wie npm es anlegt: claude.cmd ruft ein Skript mit dem node.exe aus dem PATH.
writeFileSync(join(bin, 'claude.cmd'), '@ECHO off\r\nnode "%~dp0\\claude.js" %*\r\n')
writeFileSync(join(bin, 'claude.js'), `
const args = process.argv.slice(2)
const session = { sessionId: '00000000-0000-4000-8000-00000000500e', id: 'smoke001', kind: 'background',
  status: 'idle', cwd: ${JSON.stringify(projectPath)}, startedAt: ${Date.now()} }
if (args[0] === 'agents') console.log(JSON.stringify([session]))
else if (args[0] === 'attach' && args[1] === '--help') console.log('Usage: claude attach [options] <id>')
else if (args[0] === 'attach') {
  if (${breakTerminal}) process.exit(1)
  process.stdout.write(${JSON.stringify(LINE)} + '\\r\\n')
  process.stdin.resume()
} else if (args[0] === '--version') console.log('2.1.336 (Claude Code)')
else process.exit(2)
`)

const env = { ...process.env, PATH: [bin, process.env.PATH].join(delimiter), CLAUDE_CONFIG_DIR: claudeHome, MINIMAP_LANGUAGE: 'de' }
for (const name of ['ELECTRON_RUN_AS_NODE', 'TERM_PROGRAM', 'WT_SESSION', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT']) delete env[name]

const app = spawn(exe, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`], { env, stdio: 'ignore' })
let failure
try {
  const start = await page((target) => target.type === 'page')
  if (!(await until(() => start.evaluate('typeof window.minimap?.environments'), (type) => type === 'object', 30_000))) {
    throw new Error('Die Startseite lädt nicht.')
  }
  // Nicht warten: Das Startfenster schließt, sobald die Umgebung offen ist.
  await start.evaluate(`void window.minimap.environments.open(${JSON.stringify(projectPath)}), 1`)
  const shown = await until(async () => {
    for (const target of await targets()) {
      const view = await connect(target)
      const text = await view.evaluate(`document.querySelector('article.has-live .xterm-rows')?.innerText ?? ''`)
      if (text.includes(LINE)) return view
    }
    return undefined
  }, Boolean, 30_000)
  if (!shown) throw new Error(`Das Terminal zeigt „${LINE}“ nicht.`)
  console.log(`Terminal angehängt, Ausgabe gelesen: ${LINE}`)
  for (const target of await targets()) await (await connect(target)).evaluate('window.close(), 1').catch(() => {})
} catch (error) {
  failure = error
}

const ended = await until(() => app.exitCode !== null, Boolean, 15_000)
const left = leftover()
if (!ended || left.length) {
  for (const pid of [app.pid, ...left.map((p) => p.ProcessId)]) {
    try { process.kill(pid) } catch { /* schon weg */ }
  }
}
await pause(1000)
try {
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
} catch {
  console.warn(`Arbeitsordner nicht gelöscht: ${work}`)
}
if (failure) fail(failure.message)
if (!ended) fail('Die App hat sich nach dem Schließen der Fenster nicht beendet.')
if (left.length) fail(`Nach dem Beenden laufen noch: ${left.map((p) => `${p.Name} (${p.ProcessId})`).join(', ')}`)
console.log('Paket gestartet, Terminal angehängt, App beendet, kein Prozess übrig.')
process.exit(0)

/** Prozesse, die zu diesem Lauf gehören: das Paket oder das nachgebaute claude. */
function leftover() {
  const script = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -notlike '*Get-CimInstance*' } | Where-Object { $_.ExecutablePath -like '${unpacked.replaceAll("'", "''")}*' -or $_.CommandLine -like '*${work.replaceAll("'", "''")}*' } | Select-Object Name, ProcessId | ConvertTo-Json -Compress`
  const out = execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim()
  if (!out) return []
  const parsed = JSON.parse(out)
  return (Array.isArray(parsed) ? parsed : [parsed]).filter((p) => p.ProcessId !== process.pid)
}

async function until(probe, ok, timeout) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try {
      const value = await probe()
      if (ok(value)) return value
    } catch { /* noch nicht bereit */ }
    await pause(250)
  }
  return undefined
}

async function targets() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
  return list.filter((target) => target.type === 'page')
}

/** Wartet auf eine Seite über das Chrome DevTools Protocol und gibt `evaluate` dafür. */
async function page(wanted) {
  const target = await until(async () => (await targets()).find(wanted), Boolean, 30_000)
  if (!target) throw new Error('Kein Fenster der App erschienen.')
  return connect(target)
}

async function connect(target) {
  if (connections.has(target.id)) return connections.get(target.id)
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done, broke) => { socket.onopen = done; socket.onerror = broke })
  let id = 0
  const pending = new Map()
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data)
    pending.get(message.id)?.(message)
    pending.delete(message.id)
  }
  const view = {
    id: target.id,
    async evaluate(expression) {
      const n = ++id
      const answer = new Promise((done, broke) => {
        pending.set(n, done)
        // Eine Seite, die gerade schließt, antwortet nie.
        setTimeout(() => broke(new Error('Keine Antwort der Seite.')), 5_000).unref()
      })
      socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }))
      const { result } = await answer
      if (result?.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
      return result?.result?.value
    }
  }
  socket.onclose = () => connections.delete(target.id)
  connections.set(target.id, view)
  return view
}

function fail(message) {
  console.error(`Rauchtest gescheitert: ${message}`)
  process.exit(1)
}
