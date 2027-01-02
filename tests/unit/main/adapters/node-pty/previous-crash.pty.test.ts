/** Der Kern mit dem PTY-Master stirbt hart. Der Agent protokolliert SIGHUP
 * unabhängig vom verlorenen Terminal und läuft bis zur ausdrücklichen Eskalation. */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn as spawnPty } from 'node-pty'
import { expect, it, vi } from 'vitest'
import { turnProcess } from '@src/main/adapters/turn-process'
import { psProcesses } from '@src/main/adapters/node-pty/process-tree'

const agent = [
  "process.on('SIGHUP', () => require('node:fs').appendFileSync(process.argv[1], 'H'))",
  "console.log('bereit')",
  'setTimeout(() => process.exit(), 30000)'
].join('; ')
const holder = [
  "const pty = require('node-pty').spawn(process.execPath, ['-e', process.argv[1], process.argv[2]])",
  "let output = ''",
  "pty.onData(data => { output += data; if (output.includes('bereit')) process.send(pty.pid) })"
].join('; ')

async function alive(pid: number) {
  if (process.platform !== 'linux') return !turnProcess().exited(pid)
  // Auch in Containern, deren PID 1 beendete Kinder nicht abholt.
  const stat = await readFile('/proc/' + pid + '/stat', 'utf8').catch(() => '')
  return !!stat && stat.slice(stat.lastIndexOf(') ') + 2, -1)[0] !== 'Z'
}

async function terminalPid(core: ReturnType<typeof spawn>) {
  const gone = new AbortController()
  core.once('exit', () => gone.abort())
  const signal = AbortSignal.any([gone.signal, AbortSignal.timeout(8000)])
  const [ready] = await once(core, 'message', { signal })
  if (typeof ready !== 'number' || ready <= 1) throw Error('Keine PTY-Wurzel')
  return ready
}

async function stopFixture(core: ReturnType<typeof spawn>, pid?: number, stamp?: string) {
  if (core.exitCode === null && core.signalCode === null) core.kill('SIGKILL')
  if (pid && stamp && turnProcess().startOf!(pid) === stamp && (await alive(pid))) process.kill(pid, 'SIGKILL')
}

// Eine unabhängige PTY muss nach beiden Signalen noch selbst antworten.
// Nur ein Echo des Terminals reicht als Lebenszeichen nicht.
function bystander() {
  const script = [
    'process.stdin.setRawMode(true)',
    "process.stdin.on('data', () => console.log('antwort'))",
    "console.log('bereit')",
    'setTimeout(() => process.exit(), 30000)'
  ].join('; ')
  const pty = spawnPty(process.execPath, ['-e', script], { cols: 80, rows: 24 })
  let output = ''
  let done = false
  pty.onExit(() => {
    done = true
  })
  pty.onData((data) => {
    output += data
  })
  return {
    pid: pty.pid,
    ready: () => vi.waitFor(() => expect(output).toContain('bereit'), { timeout: 5000 }),
    async check() {
      output = ''
      pty.write('x')
      await vi.waitFor(() => expect(output).toContain('antwort'))
    },
    close() {
      if (!done) pty.kill('SIGKILL')
    }
  }
}

async function ttyOf(pid: number) {
  const row = (await psProcesses().snapshot())?.find((item) => item.pid === pid)
  if (!row || row.pgid !== pid) throw Error('Keine eigene Terminalgruppe')
  return row.tty
}

async function checkTty(pid: number, previous: string, foreign: string) {
  const current = await ttyOf(pid)
  expect(current).not.toBe(foreign)
  if (process.platform === 'linux') expect(current).toBe('?')
  if (process.platform === 'darwin') {
    // Entweder ist die Bindung weg, oder ps führt noch genau das ursprüngliche Terminal.
    expect(['??', previous]).toContain(current)
    console.info('macOS tty laut ps', { previous, current, foreign })
  }
}

it('beendet die alte Terminalgruppe nach einem echten Absturz ihres Halters', async ({ skip }) => {
  skip(process.platform === 'win32', 'Nur Unix trennt die PTY mit SIGHUP.')
  const dir = await mkdtemp(join(tmpdir(), 'minimap-pty-'))
  const log = join(dir, 'signal')
  const other = bystander()
  const core = spawn(process.execPath, ['-e', holder, agent, log], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] })
  let pid: number | undefined
  let stamp: string | undefined
  try {
    const ready = await terminalPid(core)
    pid = ready
    stamp = turnProcess().startOf!(pid)
    expect(stamp).toBeTruthy()
    await other.ready()
    const previous = await ttyOf(pid)
    const foreign = await ttyOf(other.pid)
    expect(['?', '??', '-', foreign]).not.toContain(previous)
    expect(['?', '??', '-']).not.toContain(foreign)
    const closed = once(core, 'exit')
    core.kill('SIGKILL')
    await closed
    const received = () => readFile(log, 'utf8').catch(() => '')
    if (process.platform === 'linux') await vi.waitFor(async () => expect(await received()).toContain('H'))
    const next = turnProcess()
    await checkTty(pid, previous, foreign)
    expect(next.startOf!(pid)).toBe(stamp)
    const before = await received()
    expect(await next.stopTerminal!(pid, stamp!, true)).toBe(false)
    expect(await next.stopTerminal!(pid, stamp!, false)).toBe(true)
    await vi.waitFor(async () => expect((await received()).length).toBeGreaterThan(before.length))
    expect(await alive(pid)).toBe(true)
    await other.check()
    expect(await next.stopTerminal!(pid, stamp!, true)).toBe(true)
    await vi.waitFor(async () => expect(await alive(ready)).toBe(false), { timeout: 5000 })
    // Bei SIGKILL kann der Hauptfaden bereits Z sein, bevor alle übrigen Fäden enden.
    await vi.waitFor(() => expect(next.exited(ready)).toBe(true), { timeout: 5000 })
    await vi.waitFor(() => expect(next.terminalPending!(ready, stamp!)).toBe(false), { timeout: 5000 })
    await other.check()
  } finally {
    other.close()
    await stopFixture(core, pid, stamp)
    await rm(dir, { recursive: true, force: true })
  }
}, 20000)
