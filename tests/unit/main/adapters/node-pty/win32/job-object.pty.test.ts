/**
 * Prozessbaum unter Windows mit echtem ConPTY, echtem node-pty und dem echten
 * Addon (terminal/25): der Helfer (`ptyHost`) unter Node, ohne Electron. Das
 * Addon nutzt nur Node-API und lädt darum unter Node wie im Helfer. Nicht Teil
 * von `npm run check`, sondern von `npm run test:pty`.
 *
 * Das Programm startet ein Kind mit `detached`: Es löst sich von der
 * Pseudokonsole und überlebt ihr Schließen. Kinder an der Konsole enden schon
 * mit ihr (gemessen, siehe Ticket).
 */
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { spawn } from 'node-pty'
import { afterEach, describe, expect, it } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { ptyHost, type PtyMessage } from '@src/main/adapters/node-pty/win32/host'
import { loadProcessJobs, type ProcessJobs } from '@src/main/adapters/node-pty/win32/job-object'

const require = createRequire(import.meta.url)
const ADDON = resolve(import.meta.dirname, '../../../../../../native/job-object/prebuilds/win32-x64/job_object.node')

/** Startet ein gelöstes Kind, meldet `survivor <PID>` und läuft weiter. */
const PROGRAM = [
  "const { spawn } = require('node:child_process')",
  "const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { detached: true, stdio: 'ignore', windowsHide: true })",
  'child.unref()',
  'console.log(`survivor ${child.pid}`)',
  'setInterval(() => {}, 1000)'
].join('; ')

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

async function until(condition: () => boolean, ms: number): Promise<boolean> {
  const deadline = Date.now() + ms
  while (!condition() && Date.now() < deadline) await sleep(20)
  return condition()
}

const survivors: number[] = []
afterEach(() => {
  for (const pid of survivors.splice(0)) if (alive(pid)) process.kill(pid)
})

/** Ein Terminal im Helfer bis `survivor <PID>`; dann das Beenden durch die App wie in `pty.ts`. */
async function runTree(jobs: ProcessJobs | undefined, ending: Array<'kill' | 'force'>) {
  const sent: PtyMessage[] = []
  const host = ptyHost({
    send: (message) => sent.push(message),
    spawn: (file, args, options) => {
      const pty = spawn(file, args, options)
      const events = pty as unknown as { on(event: 'error', listener: (error: Error) => void): void }
      return Object.assign(pty, { onError: (listener: (error: Error) => void) => events.on('error', listener) })
    },
    conpty: () => ({ present: true, path: 'conpty.dll' }),
    killProcess: (pid) => {
      try {
        process.kill(pid)
      } catch {
        // Schon beendet.
      }
    },
    ...(jobs && { jobs }),
    batchMs: 5
  })
  host.handle({
    kind: 'start',
    id: 1,
    file: process.execPath,
    args: ['-e', PROGRAM],
    options: { cols: 80, rows: 24, cwd: process.cwd(), env: { ...process.env } as Record<string, string> }
  })
  const output = () =>
    sent
      .filter((message) => message.kind === 'data')
      .map((message) => message.data)
      .join('')
  expect(await until(() => /survivor \d+/.test(output()), 10_000), 'survivor <PID>').toBe(true)
  const survivor = Number(/survivor (\d+)/.exec(output())?.[1])
  survivors.push(survivor)
  // Vor dem Beenden: welche Prozesse der Job unter dem Terminal kennt (für Ticket 49).
  host.handle({ kind: 'processes', id: 1, request: 1 })
  const listed = sent.find((message) => message.kind === 'processes')
  for (const kind of ending) host.handle({ kind, id: 1 })
  expect(await until(() => sent.some((message) => message.kind === 'exit'), 5_000), 'Ende').toBe(true)
  return { survivor, listed, exit: sent.find((message) => message.kind === 'exit') }
}

describe('Prozessbaum unter Windows mit echtem ConPTY (terminal/25)', () => {
  skipAllIf(process.platform !== 'win32', 'nur unter Windows: Job-Objekte und echtes ConPTY')
  const loaded = loadProcessJobs(ADDON, (path) => require(path))

  it('das Addon lädt unter Node', () => {
    expect(loaded).toHaveProperty('jobs')
  })

  it('mit Job-Objekt: Nach kill lebt spätestens 1 s nach dem Ende kein gelöstes Kind mehr', async () => {
    const { survivor, exit } = await runTree('jobs' in loaded ? loaded.jobs : undefined, ['kill'])
    expect(exit).toMatchObject({ killed: true })
    expect(exit).not.toHaveProperty('swallowed')
    expect(await until(() => !alive(survivor), 3_000), `Prozess ${survivor} lebt noch`).toBe(true)
  }, 20_000)

  it('mit Job-Objekt: Die Prozesse unter dem Terminal nennen das gelöste Kind, ohne den Prozess des Terminals', async () => {
    const { listed } = await runTree('jobs' in loaded ? loaded.jobs : undefined, ['force'])
    expect(listed).toMatchObject({ kind: 'processes', processes: [{ command: 'node.exe' }] })
  }, 20_000)

  it('mit Job-Objekt: force beendet den Baum sofort', async () => {
    const { survivor } = await runTree('jobs' in loaded ? loaded.jobs : undefined, ['force'])
    expect(await until(() => !alive(survivor), 500), `Prozess ${survivor} lebt noch`).toBe(true)
  }, 20_000)

  it('Messung ohne Job-Objekt: Das gelöste Kind überlebt kill und force (wie vor terminal/25)', async () => {
    const { survivor } = await runTree(undefined, ['kill', 'force'])
    await sleep(1_500)
    expect(alive(survivor)).toBe(true)
  }, 20_000)
})
