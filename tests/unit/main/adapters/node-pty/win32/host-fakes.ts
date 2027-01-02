/** PTY, Job-Objekte und ein Helfer zum Zusehen, für die Tests von `ptyHost` (`host.test.ts`, `host.jobs.test.ts`). */
import { vi } from 'vitest'
import { ptyHost, type FakeablePty, type PtyMessage } from '@src/main/adapters/node-pty/win32/host'
import type { JobProcess, ProcessJobs } from '@src/main/adapters/node-pty/win32/job-object'

/** Eine PTY zum Zusehen: Ausgabe und Ende löst der Test aus. */
export function fakePty(pid: number) {
  const data: ((data: string) => void)[] = []
  const exit: ((exit: { exitCode: number | undefined; signal?: number }) => void)[] = []
  const errors: ((error: Error) => void)[] = []
  const pty = {
    pid,
    write: vi.fn(),
    resize: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    kill: vi.fn(),
    onData: (listener: (data: string) => void) => {
      data.push(listener)
    },
    onExit: (listener: (exit: { exitCode: number | undefined; signal?: number }) => void) => {
      exit.push(listener)
    },
    onError: (listener: (error: Error) => void) => {
      errors.push(listener)
    },
    /** Wie node-pty: Ohne zweiten Zuhörer würfe der Fehler und beendete den Helfer. */
    fail: (error: Error) => {
      if (errors.length === 0) throw error
      errors.forEach((listener) => listener(error))
    },
    output: (text: string) => data.forEach((listener) => listener(text)),
    end: (exitCode: number | undefined) => exit.forEach((listener) => listener({ exitCode }))
  }
  return pty satisfies FakeablePty & object
}

/** Job-Objekte zum Zusehen: welche PIDs hineinkamen und was mit jedem Job geschah (terminal/25). */
export function fakeJobs(fails = false, listed: readonly JobProcess[] = []) {
  const contained: number[] = []
  const events: string[] = []
  const jobs: ProcessJobs = {
    contain(pid) {
      contained.push(pid)
      if (fails) return { error: 5 }
      return {
        job: {
          processes: () => listed,
          signal: () => void events.push(`signal ${pid}`),
          terminate: () => void events.push(`terminate ${pid}`),
          release: () => void events.push(`release ${pid}`)
        }
      }
    }
  }
  return { jobs, contained, events }
}

export function setupHost(
  pid = (index: number) => 100 + index,
  jobs?: ProcessJobs,
  previousTerminal?: Parameters<typeof ptyHost>[0]['previousTerminal']
) {
  const sent: PtyMessage[] = []
  const ptys: ReturnType<typeof fakePty>[] = []
  const killProcess = vi.fn()
  const host = ptyHost({
    ...(jobs && { jobs }),
    ...(previousTerminal && { previousTerminal }),
    send: (message) => sent.push(message),
    spawn: () => {
      const pty = fakePty(pid(ptys.length))
      ptys.push(pty)
      return pty
    },
    conpty: () => ({ present: true, path: 'conpty.dll' }),
    killProcess,
    batchMs: 5
  })
  const start = (id: number) => host.handle({ kind: 'start', id, file: 'claude', args: ['attach'], options: {} })
  return { host, sent, ptys, start, killProcess }
}
