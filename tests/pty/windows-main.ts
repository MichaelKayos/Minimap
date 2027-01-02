import { app, utilityProcess, type UtilityProcess } from 'electron'
import { mkdtempSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { platformStart } from '../../src/main/adapters/process-start'
import { runCase } from './conformance'
import { fetchAsksNobody } from './git-input'
import { windowsCases } from './windows-cases'
import { windowsDriver } from './windows-driver'
import { windowsPty, jobObjectAddon } from '../../src/main/adapters/node-pty/win32/pty'
import type { PtyRequest } from '../../src/main/adapters/node-pty/win32/host'
import type { PtyPort } from '../../src/main/ports/pty'
import { platform } from '../../src/main/adapters/platform'

const node = process.argv[3]!
const addon = jobObjectAddon({ packaged: false, bundled: (...parts) => join(process.cwd(), ...parts) })
const fork = utilityProcess.fork.bind(utilityProcess)
let helper: UtilityProcess | undefined
let current: PtyPort | undefined

// Den echten Helfer für crashHelper festhalten. Die Beendigungsanforderungen
// unverändert weiterleiten und für rawKills mitzählen (ein Terminal je solcher Fall).
const rawKills: string[] = []
utilityProcess.fork = (...args) => {
  const child = fork(...args)
  const send = child.postMessage.bind(child)
  child.postMessage = (message: PtyRequest, transfer) => {
    if (message.kind === 'kill' || message.kind === 'force') rawKills.push(message.kind)
    send(message, transfer)
  }
  helper = child
  return child
}

function shutdown() {
  current?.shutdown()
  current = undefined
}

async function adapter() {
  if (current) return current
  let markReady!: (value: Record<string, unknown>) => void
  const ready = new Promise<Record<string, unknown>>((resolve) => {
    markReady = resolve
  })
  current = windowsPty(
    { info: (_, details) => markReady(details), error: console.error, warn: () => {}, debug: () => {} },
    addon
  )
  current.warmUp()
  const limit = setTimeout(() => markReady({ error: 'Kein hello des Helfers' }), 20_000)
  const info = await ready
  clearTimeout(limit)
  if (info['jobObject'] !== 'geladen' || info['conpty'] !== 'mitgeliefert') throw new Error(JSON.stringify(info))
  return current
}

/** Mit dem Git, das auch die App nähme. Vitest entfernt den Ordner mit dem Testprofil. */
async function gitInput() {
  const command = await platform.gitTerminal()
  if (!command) throw new Error('Kein Git für das Terminal gefunden')
  await fetchAsksNobody(mkdtempSync(join(import.meta.dirname, '..', 'minimap git ')), command, await adapter())
}

/** Eine eigene App je Versuch. Der Agent quittiert Strg+C,
 * bleibt aber bis zur zweiten Entscheidung am Leben. Die Fristen räumen
 * auch dann auf, wenn der Test vor seiner ersten Entscheidung abbricht. */
async function crashProbe() {
  const startup = setTimeout(() => {
    shutdown()
    app.exit(1)
  }, 35000)
  const directory = process.argv[5]!
  const port = await adapter()
  const helperPid = helper?.pid
  const helperStamp = helperPid && platformStart(helperPid, 'win32')
  if (!helperPid || !helperStamp) throw Error('Startzeit des ConPTY-Helfers fehlt')
  const { pid, stamp } = await startProbe(port, directory)
  const temp = join(directory, 'crash.tmp')
  writeFileSync(temp, JSON.stringify({ pid, stamp, helperPid, helperStamp }))
  renameSync(temp, join(directory, 'crash.json'))
  clearTimeout(startup)
  // Vitest beendet diesen Kern von außen. Kein regulärer Shutdown vor dem Absturz.
  await new Promise<void>((done) => setTimeout(done, 60000))
  shutdown()
}

async function startProbe(port: PtyPort, directory: string) {
  const agent = [
    "const ack = () => require('node:fs').writeFileSync('soft', 'ok')",
    "process.on('SIGINT', ack)",
    'process.stdin.setRawMode(true)',
    "process.stdin.on('data', data => { if (data.includes(3)) ack() })",
    "console.log('bereit')",
    'setTimeout(() => process.exit(2), 90000)'
  ].join('; ')
  const pty = port.spawn({
    file: node,
    args: ['-e', agent],
    env: { SystemRoot: process.env['SystemRoot']! },
    cwd: directory,
    cols: 80,
    rows: 24,
    tree: 'session'
  })
  let output = ''
  const ready = new Promise<void>((done) => {
    pty.onData((data) => {
      output += data
      if (output.includes('bereit')) done()
    })
  })
  if (!(await pty.started)) throw Error('Start der Test-PTY fehlgeschlagen')
  await ready
  const pid = pty.pid?.()
  const stamp = pid && platformStart(pid, 'win32')
  if (!pid || !stamp || !(await pty.tree())) throw Error('Startbeleg oder Job der Test-PTY fehlt')
  return { pid, stamp }
}

async function run() {
  if (process.argv[4] === 'crash' || process.argv[4] === 'helper') return crashProbe()
  return conformance()
}

async function conformance() {
  // Ein unabhängiger Testdienst außerhalb aller Terminal-Jobs, ohne Claude.
  const service = spawn(node, ['-e', 'process.stdin.resume()'], {
    env: { SystemRoot: process.env['SystemRoot'] },
    windowsHide: true,
    stdio: ['pipe', 'ignore', 'ignore']
  })
  await once(service, 'spawn')
  try {
    for (const id of process.argv.slice(4)) {
      const test = windowsCases[Number(id)]
      if (!test) throw new Error('Unbekannter Fall ' + id)
      const result = join(import.meta.dirname, '..', id)
      try {
        rawKills.length = 0
        if ('scenario' in test) {
          await gitInput()
          writeFileSync(result, 'ok')
          continue
        }
        const driver = windowsDriver(node, await adapter(), rawKills, shutdown, () => {
          if (!helper?.kill()) throw new Error('Der Test konnte den Helfer nicht beenden')
        })
        await runCase(driver, test)
        if (service.exitCode !== null || service.signalCode !== null)
          throw new Error('Der unabhängige Dienst ist beendet')
        writeFileSync(result, 'ok')
      } catch (error) {
        shutdown()
        writeFileSync(result, error instanceof Error ? (error.stack ?? error.message) : String(error))
      }
    }
  } finally {
    shutdown()
    service.stdin.end()
  }
}

app.disableHardwareAcceleration()
app
  .whenReady()
  .then(run)
  .then(() => app.exit(0))
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
