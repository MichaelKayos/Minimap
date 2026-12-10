// Messlatte für .scratch/windows-terminal (Ticket 01): Wie schnell und wie
// ruhig zeigt `claude attach` sein Bild, mit dem in Windows eingebauten ConPTY
// und mit dem, das node-pty mitbringt (`useConptyDll`)?
//
// Startet eine Session ohne Nachricht mit `claude --bg`, hängt sich einmal zum
// Aufwärmen an (das erste Anhängen baut die Session auf) und dann je ConPTY
// einmal wie Minimap über node-pty. Ändert zweimal die Größe, beendet den
// Prozess mit einem einzigen `kill` und zum Schluss die Session (nicht gelöscht).
// Beantwortet DA1 (`ESC[c`) wie xterm.js, sonst wartet das mitgelieferte ConPTY 3 s.
// Gibt nur Zeiten, Zähler und Bytes aus, keine Inhalte.
//
// Aufruf: node scripts/measure/measure-terminal.mjs <vertrauter Ordner>
// Der Ordner muss in Claude Code schon vertraut sein („Workspace not trusted“ sonst).
// Mit `--suchen` statt des Ordners nennt es nur, welches `claude` es starten würde.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, release } from 'node:os'
import { dirname, join } from 'node:path'
// Dieselbe Suche nach `claude` (auch `claude.cmd` von npm) und dieselbe Umgebung
// wie die App. Node lädt die TypeScript-Datei direkt; sie hängt nur an `node:*`.
import { claudeEnvironment, findClaudeLaunch } from '../../src/main/adapters/platform/win32-launch.ts'
import { runChild } from '../lib/run-child.mjs'

const [folderArg] = process.argv.slice(2)
if (!folderArg || process.platform !== 'win32') {
  console.error('Aufruf unter Windows: node scripts/measure/measure-terminal.mjs <vertrauter Ordner>|--suchen')
  process.exit(2)
}
const found = findClaudeLaunch(process.env.PATH ?? '', homedir())
if (!found) {
  console.error('claude nicht gefunden: weder claude.exe noch ein claude.cmd mit erreichbarem Ziel im PATH.')
  process.exit(1)
}
const launch = found
const folder = folderArg
/** Die Argumente für `launch.file`: bei `claude.cmd` mit dem Skript für Node davor. */
const claudeArgs = (args) => [...launch.prefixArgs, ...args]
if (folderArg === '--suchen') {
  console.log(JSON.stringify(launch, null, 2))
  process.exit(0)
}
const require = createRequire(join(import.meta.dirname, '..', '..', 'package.json'))
const pty = require('node-pty')

/** Bis hierhin ohne neue Ausgabe gilt der Aufbau als fertig. */
const QUIET_MS = 1_500
/** Länger wartet das Skript auf keinen Schritt. */
const GIVE_UP_MS = 20_000
const SIZE = { cols: 120, rows: 40 }
const RESIZES = [{ cols: 80, rows: 30 }, SIZE]
const ESC = '\x1b'
/** Primäre Geräteattribute: `ESC[c` oder `ESC[0c`. */
const isDa1 = (data) => data.includes(`${ESC}[c`) || data.includes(`${ESC}[0c`)
const DA1_ANSWER = '\x1b[?1;2c'

/** Wie Minimap: ohne die Kennung des Terminals, aus dem das Skript läuft. */
const env = claudeEnvironment()

const run = async (args) => {
  const started = performance.now()
  const result = await runChild(launch.file, claudeArgs(args), { cwd: folder, env, windowsHide: true })
  return { ...result, ms: Math.round(performance.now() - started) }
}

const count = (raw, pattern) => raw.split(pattern).length - 1

function sequences(raw) {
  return {
    bytes: raw.length,
    clearScreen: count(raw, '\x1b[2J'),
    cursorHide: count(raw, '\x1b[?25l'),
    cursorShow: count(raw, '\x1b[?25h'),
    syncStart: count(raw, '\x1b[?2026h'),
    syncEnd: count(raw, '\x1b[?2026l')
  }
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** Wartet, bis seit der letzten Ausgabe QUIET_MS vergangen sind. */
async function quiet(state) {
  const until = performance.now() + GIVE_UP_MS
  while (performance.now() < until) {
    await sleep(50)
    if (state.last !== undefined && performance.now() - state.last >= QUIET_MS) return true
  }
  return false
}

async function attach(id, useConptyDll) {
  /** @type {{ raw: string, first?: number, last?: number, da1At?: number, exited?: number }} */
  const state = { raw: '' }
  const started = performance.now()
  const p = pty.spawn(launch.file, claudeArgs(['attach', id]), {
    name: 'xterm-256color',
    ...SIZE,
    cwd: folder,
    env,
    useConptyDll
  })
  const spawnMs = performance.now() - started
  p.onData((data) => {
    const now = performance.now()
    state.first ??= now
    state.last = now
    state.raw += data
    if (state.da1At === undefined && isDa1(data)) {
      state.da1At = now
      p.write(DA1_ANSWER)
    }
  })
  p.onExit(() => (state.exited = performance.now()))

  const settled = await quiet(state)
  const build = { ...sequences(state.raw) }
  /** @type {{ resizes: object[], [key: string]: unknown }} */
  const result = {
    useConptyDll,
    spawnBlockedMs: Math.round(spawnMs),
    firstOutputMs: state.first === undefined ? null : Math.round(state.first - started),
    builtMs: settled && state.last !== undefined ? Math.round(state.last - started) : null,
    da1AskedAfterMs: state.da1At === undefined ? null : Math.round(state.da1At - started),
    build,
    resizes: []
  }
  for (const size of RESIZES) {
    const before = state.raw.length
    const at = performance.now()
    p.resize(size.cols, size.rows)
    await quiet(state)
    const raw = state.raw.slice(before)
    result.resizes.push({
      ...size,
      lastOutputMs: (state.last ?? 0) > at ? Math.round((state.last ?? 0) - at) : 0,
      ...sequences(raw)
    })
  }

  const killAt = performance.now()
  // Nur ein kill: Ein zweites lässt node-pty mit dem mitgelieferten ConPTY abstürzen (#983).
  try {
    p.kill()
  } catch {
    /* schon beendet */
  }
  while (state.exited === undefined && performance.now() - killAt < 5_000) await sleep(20)
  result.killMs = state.exited === undefined ? null : Math.round(state.exited - killAt)
  return result
}

const shortId = (out) =>
  /^backgrounded\W+([\w-]+)/m.exec(out.replace(new RegExp(`${ESC}\\[[\\d;?]*[a-zA-Z]`, 'g'), ''))?.[1]

function safe(fn) {
  try {
    return fn()
  } catch (error) {
    return `Fehler: ${error instanceof Error ? error.message : String(error)}`
  }
}

const conptyDll = join(
  dirname(require.resolve('node-pty/package.json')),
  'prebuilds',
  `win32-${process.arch}`,
  'conpty',
  'conpty.dll'
)
const report = {
  windowsRelease: release(),
  node: process.version,
  nodePty: safe(() => require('node-pty/package.json').version),
  claudeVersion: safe(() => execFileSync(launch.file, claudeArgs(['--version']), { encoding: 'utf8' }).trim()),
  bundledConptyPresent: existsSync(conptyDll)
}

const start = await run(['--bg', '--name=minimap-messlatte'])
const id = shortId(start.out)
if (!id) {
  console.error(`claude --bg (Code ${start.code}) ohne ID. Ist der Ordner vertraut?`)
  process.exit(1)
}
report.backgroundMs = start.ms
try {
  report.firstAttach = await attach(id, false)
  report.builtIn = await attach(id, false)
  report.bundled = report.bundledConptyPresent ? await attach(id, true) : null
} finally {
  report.stopMs = (await run(['stop', id])).ms
}

console.log(JSON.stringify(report, null, 2))
// Die Konsolenliste von node-pty kann nach kill() noch melden; das Ergebnis steht.
process.exit(0)
