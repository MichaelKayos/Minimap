/* oxlint-disable no-control-regex -- Das Skript sucht Steuerfolgen. */
// Messung für .scratch/feinschliff (Ticket 02): Wie lange dauert es vom Start
// der PTY bis zur ersten Ausgabe von `claude attach`, wenn DA1 wie im Helfer
// sofort beantwortet wird? Mit dem ConPTY, das node-pty mitbringt.
//
// Erste Ausgabe von claude heißt: nach dem Vorspann des ConPTY.
//
// Startet eine Session ohne Nachricht mit `claude --bg`, hängt sich einmal zum
// Aufwärmen an und dann `runs`-mal. Jedes Anhängen endet nach der ersten
// Ausgabe mit einem einzigen `kill`. Zum Schluss `claude stop`.
// Gibt nur Zeiten aus, keine Inhalte.
//
// Aufruf: node scripts/measure-pty-start.mjs <vertrauter Ordner> [runs]
import { spawn as spawnChild } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'

const [folder, runsArg = '10'] = process.argv.slice(2)
if (!folder || process.platform !== 'win32') {
  console.error('Aufruf unter Windows: node scripts/measure-pty-start.mjs <vertrauter Ordner> [runs]')
  process.exit(2)
}
const require = createRequire(join(import.meta.dirname, '..', 'package.json'))
const pty = require('node-pty')
const version = require('node-pty/package.json').version

/** claude.exe im PATH oder in ~/.local/bin, wie die App ohne npm-Shim. */
const claude = [...(process.env.PATH ?? '').split(delimiter), join(homedir(), '.local', 'bin')]
  .map((entry) => join(entry.trim().replace(/^"(.*)"$/, '$1'), 'claude.exe')).find((file) => existsSync(file))
if (!claude) {
  console.error('claude.exe nicht gefunden')
  process.exit(2)
}

const DA1_ANSWER = '\x1b[?1;2c'
const PROLOGUE = /^(?:\x1b\[1t|\x1b\[0?c|\x1b\[\?1004h|\x1b\[\?9001h)+$/
const GIVE_UP_MS = 20_000

const run = (args) => new Promise((done) => {
  const child = spawnChild(claude, args, { cwd: folder, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  child.stdout.on('data', (d) => (out += d))
  child.stderr.on('data', (d) => (out += d))
  child.on('close', (code) => done({ code, out }))
})

/** Ein Anhängen: Zeit bis `started` (pid > 0) und bis zur ersten Ausgabe von claude. */
function attach(id) {
  return new Promise((done) => {
    const started = performance.now()
    const term = pty.spawn(claude, ['attach', id], { cols: 120, rows: 40, cwd: folder, useConptyDll: true, env: { ...process.env, TERM: 'xterm-256color' } })
    let first = true
    let da1 = false
    /** Ob eine DA1-Abfrage irgendwo in der Ausgabe stand, nicht nur am Anfang. */
    let da1Anywhere = 0
    let finished = false
    const finish = (result) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      try { term.kill() } catch { /* schon weg */ }
      done(result)
    }
    const timer = setTimeout(() => finish({ firstOutputMs: undefined, da1 }), GIVE_UP_MS)
    let firstOutputMs
    term.onData((data) => {
      da1Anywhere += data.split(/\x1b\[0?c/).length - 1
      // Wie der Helfer (src/main/windows-pty-da1.ts): Vorspann des ConPTY
      // zurückhalten, DA1 darin sofort beantworten.
      if (first) {
        if (PROLOGUE.test(data)) {
          if (/\x1b\[0?c/.test(data)) {
            da1 = true
            term.write(DA1_ANSWER)
          }
          return
        }
        first = false
      }
      if (firstOutputMs !== undefined) return
      firstOutputMs = Math.round(performance.now() - started)
      // Noch kurz weiterlesen: Steht eine Abfrage später im Strom?
      setTimeout(() => finish({ firstOutputMs, da1, da1Anywhere }), 1_500)
    })
    term.onExit(({ exitCode }) => finish({ firstOutputMs, da1, da1Anywhere, exitCode }))
  })
}

const started = await run(['--bg', '--name', 'Messung PTY-Start'])
const id = /[0-9a-f]{8}/.exec(started.out)?.[0]
if (!id) {
  console.error(`claude --bg gab keine ID (Code ${started.code})`)
  process.exit(1)
}
console.log(`node-pty ${version}, Session ${id}`)
try {
  await attach(id)
  const results = []
  for (let index = 0; index < Number(runsArg); index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 500))
    const result = await attach(id)
    results.push(result)
    console.log(`Lauf ${index + 1}: erste Ausgabe nach ${result.firstOutputMs ?? '–'} ms, DA1 im Vorspann ${result.da1 ? 'beantwortet' : 'nicht gefragt'}, DA1 gesamt ${result.da1Anywhere}`)
  }
  const times = results.map((result) => result.firstOutputMs).filter((ms) => ms !== undefined).sort((a, b) => a - b)
  console.log(`Median ${times[Math.floor(times.length / 2)]} ms, größter Wert ${times.at(-1)} ms, ${times.length} von ${results.length} mit Ausgabe`)
} finally {
  const stop = await run(['stop', id])
  console.log(`claude stop ${id}: Code ${stop.code}`)
}
// node-pty hält Handles offen, auch nach kill.
process.exit(0)
