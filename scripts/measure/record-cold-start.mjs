// Aufzeichnung für .scratch/feinschliff (Ticket 04): die rohe Ausgabe eines
// Kaltstarts, wie Minimap sie sieht. Der Hintergrund-Dienst von `claude` darf
// nicht laufen (alle Sessions mit `claude stop` beenden, dann endet der Dienst
// `claude daemon run --origin transient` von selbst).
//
// Startet wie Minimap unter Windows eine Session über `claude --bg` in einer
// PTY und hängt sich danach mit `claude attach` an. Schreibt die Ausgabe
// beider Schritte mit Zeitstempeln als JSON, stoppt die Session zum Schluss.
//
// Aufruf: node scripts/measure/record-cold-start.mjs <vertrauter Ordner> <Ausgabe.json>
import { spawn as spawnChild } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

const [folderArg, target] = process.argv.slice(2)
if (!folderArg || !target || process.platform !== 'win32') {
  console.error('Aufruf unter Windows: node scripts/measure/record-cold-start.mjs <vertrauter Ordner> <Ausgabe.json>')
  process.exit(2)
}
const require = createRequire(join(import.meta.dirname, '..', '..', 'package.json'))
const pty = require('node-pty')
const folder = folderArg
const found = [...(process.env.PATH ?? '').split(delimiter), join(homedir(), '.local', 'bin')]
  .map((entry) => join(entry.trim().replace(/^"(.*)"$/, '$1'), 'claude.exe'))
  .find((file) => existsSync(file))
if (!found) throw new Error('claude.exe nicht gefunden')
const claude = found

const DA1_ANSWER = '\x1b[?1;2c'

/** Läuft `args` in einer PTY, bis der Prozess endet oder `stopAfterMs` vorbei ist. */
function record(args, stopAfterMs) {
  return new Promise((done) => {
    const started = performance.now()
    const chunks = []
    const term = pty.spawn(claude, args, {
      cols: 120,
      rows: 30,
      cwd: folder,
      useConptyDll: true,
      env: { ...process.env, TERM: 'xterm-256color' }
    })
    let answered = false
    term.onData((data) => {
      chunks.push({ ms: Math.round(performance.now() - started), data })
      // Wie der Helfer: DA1 des ConPTY sofort beantworten.
      if (!answered && data.includes('\x1b[c')) {
        answered = true
        term.write(DA1_ANSWER)
      }
    })
    let finished = false
    const finish = (exitCode) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      try {
        term.kill()
      } catch {
        /* schon weg */
      }
      done({ args: args.map((arg) => (/^[0-9a-f]{8}$/.test(arg) ? '<id>' : arg)), exitCode, chunks })
    }
    const timer = setTimeout(() => finish(undefined), stopAfterMs)
    term.onExit(({ exitCode }) => finish(exitCode))
  })
}

const run = (args) =>
  new Promise((done) => {
    const child = spawnChild(claude, args, { cwd: folder, windowsHide: true })
    child.on('close', (code) => done(code))
  })

const bg = await record(['--bg', '--name', 'Kaltstart-Aufnahme'], 30_000)
const text = bg.chunks.map((chunk) => chunk.data).join('')
const id = /claude attach ([0-9a-f]{8})/.exec(text)?.[1] ?? /[0-9a-f]{8}/.exec(text)?.[0]
if (!id) throw new Error(`Keine ID in der Ausgabe von claude --bg (Code ${bg.exitCode})`)
const attach = await record(['attach', id], 12_000)
writeFileSync(
  target,
  JSON.stringify(
    { claude: 'claude 2.1.336', recorded: new Date().toISOString().slice(0, 10), steps: [bg, attach] },
    null,
    2
  ) + '\n'
)
console.log(`--bg: ${bg.chunks.length} Stücke, Code ${bg.exitCode}; attach: ${attach.chunks.length} Stücke`)
console.log(`claude stop: Code ${await run(['stop', id])}`)
process.exit(0)
