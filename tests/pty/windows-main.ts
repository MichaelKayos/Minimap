import { app, utilityProcess, type UtilityProcess } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { runCase } from './conformance'
import { windowsCases } from './windows-cases'
import { windowsDriver } from './windows-driver'
import { windowsPty, jobObjectAddon } from '../../src/main/adapters/node-pty/win32/pty'
import type { PtyRequest } from '../../src/main/adapters/node-pty/win32/host'
import type { PtyPort } from '../../src/main/ports/pty'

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

async function run() {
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
