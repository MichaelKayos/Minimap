// Diagnose für Ticket .scratch/architektur/issues/01 (Befund D0): Kommen die
// Farben von `claude attach` unter Windows in der PTY an?
//
// Startet je Fall eine Session mit `claude --bg` über Pipes (wie Minimap),
// hängt sich wie Minimap über node-pty an, schreibt die rohe Ausgabe mit und
// zählt Farbfolgen. Danach werden die Sessions beendet (nicht gelöscht).
//
// Aufruf: node scripts/diagnose-terminal-colors.mjs <vertrauter Ordner> [Ausgabeordner]
// Der Ordner muss in Claude Code schon vertraut sein („Workspace not trusted“ sonst).
import { execFileSync, spawn as spawnChild } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, release, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
// Dieselbe Suche nach `claude` (auch `claude.cmd` von npm) und dieselbe Umgebung
// wie die App. Node lädt die TypeScript-Datei direkt; sie hängt nur an `node:*`.
import { claudeEnvironment, findClaudeLaunch } from '../src/main/adapters/platform/win32-launch.ts'

const [folder, outArg] = process.argv.slice(2)
if (!folder) {
  console.error('Aufruf: node scripts/diagnose-terminal-colors.mjs <vertrauter Ordner> [Ausgabeordner]')
  process.exit(2)
}
const outDir = resolve(outArg ?? join(tmpdir(), `minimap-d0-${Date.now()}`))
mkdirSync(outDir, { recursive: true })
const require = createRequire(join(import.meta.dirname, '..', 'package.json'))
const pty = require('node-pty')

const launch = findClaudeLaunch(process.env.PATH ?? '', homedir())
if (!launch) {
  console.error('claude nicht gefunden: weder claude.exe noch ein claude.cmd mit erreichbarem Ziel im PATH.')
  process.exit(1)
}
/** Was im PATH gefunden wurde. Gestartet wird `launch.file`, bei `claude.cmd` das Ziel darin. */
const claude = launch.found
/** Die Argumente für `launch.file`: bei `claude.cmd` mit dem Skript für Node davor. */
const claudeArgs = (args) => [...launch.prefixArgs, ...args]

/** Die Umgebung der App. `without`: Variablen, die in diesem Fall fehlen. */
function appEnv(without = []) {
  const env = claudeEnvironment()
  for (const name of without) delete env[name]
  return env
}

const run = (args, env) => new Promise((done) => {
  const child = spawnChild(launch.file, claudeArgs(args), { cwd: folder, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  child.stdout.on('data', (d) => (out += d))
  child.stderr.on('data', (d) => (out += d))
  child.on('close', (code) => done({ code, out }))
})

const attach = (id, env, label) => new Promise((done) => {
  let raw = ''
  const p = pty.spawn(launch.file, claudeArgs(['attach', id]), { name: 'xterm-256color', cols: 120, rows: 40, cwd: folder, env })
  p.onData((d) => (raw += d))
  setTimeout(() => {
    try { p.kill() } catch { /* schon beendet */ }
    writeFileSync(join(outDir, `${label}.raw`), raw)
    done(raw)
  }, 9000)
})

const ESC = '\x1b'
const SGR = new RegExp(`${ESC}\\[[\\d;:]*m`, 'g')
const COLOR_SGR = new RegExp(`${ESC}\\[(?:[\\d;]*;)?(?:3[0-7]|9[0-7]|38[;:]|4[0-7]|10[0-7]|48[;:])`)
const CSI = new RegExp(`${ESC}\\[[\\d;?]*[a-zA-Z]`, 'g')

function stats(raw) {
  const sgr = raw.match(SGR) ?? []
  const color = sgr.filter((s) => COLOR_SGR.test(s))
  return { bytes: raw.length, sgr: sgr.length, colorSgr: color.length, samples: [...new Set(color)].slice(0, 5) }
}

const shortId = (out) => /^backgrounded\W+([\w-]+)/m.exec(out.replace(CSI, ''))?.[1]

function safe(fn) {
  try { return fn() } catch (error) { return `Fehler: ${error instanceof Error ? error.message : String(error)}` }
}

const report = {
  windowsRelease: release(),
  node: process.version,
  nodePty: safe(() => require('node-pty/package.json').version),
  claude,
  claudeVersion: safe(() => execFileSync(launch.file, claudeArgs(['--version']), { encoding: 'utf8' }).trim()),
  // Nur die Variablen, die Farben beeinflussen können; keine anderen Werte.
  colorEnv: Object.fromEntries(Object.entries(process.env)
    .filter(([name]) => /^(TERM|COLORTERM|TERM_PROGRAM|NO_COLOR|FORCE_COLOR|CI|CLICOLOR|CLICOLOR_FORCE|WT_SESSION|ConEmuANSI|ANSICON)$/i.test(name))),
  // Nur das Feld `theme` aus der Konfiguration von Claude Code.
  claudeTheme: safe(() => JSON.parse(readFileSync(join(homedir(), '.claude.json'), 'utf8')).theme ?? '(nicht gesetzt)'),
  cases: {}
}

const started = []
// Wie Minimap heute, und zum Vergleich ohne `TERM` und `COLORTERM` (Stand vor D0).
const cases = [
  ['wie-minimap', appEnv(), appEnv()],
  ['ohne-TERM', appEnv(['TERM', 'COLORTERM']), appEnv(['TERM'])]
]
for (const [label, startEnv, attachEnv] of cases) {
  const start = await run(['--bg', `--name=minimap-d0-${label}`], startEnv)
  const id = shortId(start.out)
  if (!id) {
    report.cases[label] = { error: `claude --bg (Code ${start.code}): ${start.out.trim().slice(0, 500)}` }
    continue
  }
  started.push(id)
  report.cases[label] = { id, ...stats(await attach(id, attachEnv, label)) }
}
for (const id of started) await run(['stop', id], appEnv())

writeFileSync(join(outDir, 'bericht.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
console.log(`\nRohdaten und Bericht: ${outDir}`)
// Die Konsolenliste von node-pty kann nach kill() noch melden; das Ergebnis steht.
process.exit(0)
