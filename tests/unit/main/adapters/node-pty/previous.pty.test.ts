/** Eine direkte Terminal-Session ignoriert die sanfte Bitte. Erst eine zweite
 * Entscheidung beendet die ursprüngliche PTY, auch aus einem neuen Register. */
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { spawn } from 'node-pty'
import { expect, it, vi } from 'vitest'
import { turnProcess } from '@src/main/adapters/turn-process'
import { ptyHost, type PtyMessage } from '@src/main/adapters/node-pty/win32/host'
import { loadProcessJobs } from '@src/main/adapters/node-pty/win32/job-object'
import { previousTerminal } from '@src/main/adapters/node-pty/win32/previous'
import { withSocketErrors } from '@src/main/adapters/node-pty/win32/socket-errors'

const program = [
  "process.on('SIGHUP', () => console.log('hangup'))",
  "process.on('SIGINT', () => console.log('hangup'))",
  'process.stdin.setRawMode(true)',
  "process.stdin.on('data', (data) => { if (data.includes(3)) console.log('hangup') })",
  "console.log('gestartet')",
  'setTimeout(() => process.exit(1), 25000)'
].join('; ')

function conpty() {
  const require = createRequire(import.meta.url)
  const loaded = loadProcessJobs(resolve('native/job-object/prebuilds/win32-x64/job_object.node'), (path) =>
    require(path)
  )
  if (!('jobs' in loaded)) throw Error(loaded.detail)
  const sent: PtyMessage[] = []
  const host = ptyHost({
    send: (message) => sent.push(message),
    spawn: (file, args, options) => withSocketErrors(spawn(file, args, options)),
    conpty: () => ({ present: true, path: 'conpty.dll' }),
    killProcess: (pid) => process.kill(pid),
    jobs: loaded.jobs,
    previousTerminal,
    batchMs: 5
  })
  host.handle({
    kind: 'start',
    id: 1,
    file: process.execPath,
    args: ['-e', program],
    options: { cols: 80, rows: 24, cwd: process.cwd(), env: { ...process.env } }
  })
  const job = () => sent.find((entry) => entry.kind === 'contained')
  return {
    output: () =>
      sent
        .filter((msg) => msg.kind === 'data')
        .map((msg) => msg.data)
        .join(''),
    pid: () => job()?.pid,
    stamp: () => job()?.stamp,
    done: () => sent.some((msg) => msg.kind === 'exit'),
    close: () => host.handle({ kind: 'shutdown' })
  }
}

function unix() {
  const pty = spawn(process.execPath, ['-e', program], { cols: 80, rows: 24 })
  let output = ''
  let done = false
  pty.onData((data) => {
    output += data
  })
  pty.onExit(() => {
    done = true
  })
  return {
    output: () => output,
    pid: () => pty.pid,
    stamp: () => turnProcess().startOf!(pty.pid),
    done: () => done,
    close: () => {
      if (!done) pty.kill('SIGKILL')
    }
  }
}

it('schont den neuen Inhaber einer PID und eskaliert am alten Terminal nur auf Anforderung', async () => {
  const pty = process.platform === 'win32' ? conpty() : unix()
  try {
    await vi.waitFor(() => expect(pty.output()).toContain('gestartet'), { timeout: 10000 })
    const pid = pty.pid()!
    const stamp = pty.stamp()!
    expect(stamp).toBeTruthy()
    const host = turnProcess()
    expect(host.startOf!(pid, stamp)).toBe(stamp)
    const previous = stamp.replace(/:\d+/, ':1')
    expect(await host.stopTerminal!(pid, previous, false)).toBe(false)
    expect(await host.stopTerminal!(pid, stamp, true)).toBe(false)
    expect(pty.output()).not.toContain('hangup')
    expect(await host.stopTerminal!(pid, stamp, false)).toBe(true)
    await vi.waitFor(() => expect(pty.output()).toContain('hangup'), { timeout: 5000 })
    expect(pty.done()).toBe(false)
    expect(host.terminalPending!(pid, stamp)).toBe(true)
    expect(await host.stopTerminal!(pid, stamp, true)).toBe(true)
    await vi.waitFor(() => expect(pty.done()).toBe(true), { timeout: 5000 })
    await vi.waitFor(() => expect(host.terminalPending!(pid, stamp)).toBe(false), { timeout: 3000 })
  } finally {
    pty.close()
  }
}, 30000)
