import { EventEmitter } from 'node:events'
import { vi } from 'vitest'
import type { PtyExit, PtyHandle } from '@src/main/ports/pty'

// Gemeinsamer Aufbau der Tests des PTY-Ports unter Windows (pty*.test.ts). Die Mocks stehen in jeder
// Testdatei, weil vi.mock nur dort vor die Importe gehoben wird; `forkingElectron` baut das Modul dafür.

export type Helper = EventEmitter & {
  postMessage: ReturnType<typeof vi.fn>
  kill: ReturnType<typeof vi.fn>
  stderr: EventEmitter
}

/** Was die Testdatei in `vi.hoisted` über die Starts des Helfers führt. */
type Forks = {
  forks: unknown[]
  forkOptions: unknown[]
  forkArgs: string[][]
  /** Lässt den nächsten Start des Helfers scheitern. */
  forkFails: { next: boolean }
}

/** Das Modul `electron` für `vi.mock`: `utilityProcess.fork` legt nachgebaute Helfer in `forks` ab. */
export function forkingElectron({ forks, forkOptions, forkArgs, forkFails }: Forks) {
  return {
    utilityProcess: {
      fork: (_path: string, args: string[], options: unknown) => {
        if (forkFails.next) {
          forkFails.next = false
          throw new Error('fork kaputt')
        }
        forkOptions.push(options)
        forkArgs.push(args)
        const process = Object.assign(new EventEmitter(), {
          postMessage: vi.fn(),
          kill: vi.fn(),
          stderr: new EventEmitter()
        })
        forks.push(process)
        return process
      }
    }
  }
}

export const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }

export const request = {
  file: 'C:\\claude.exe',
  args: ['attach', 'abc'],
  cwd: 'C:\\projekt',
  env: { TERM: 'xterm-256color' },
  cols: 80,
  rows: 24,
  tree: 'descendants' as const
}

/** Was die Terminals an den Helfer geschickt haben. */
export const requests = (of: Helper, kind: string) =>
  of.postMessage.mock.calls
    .map(([message]) => message as { kind: string; id: number })
    .filter((message) => message.kind === kind)
export const exited = (exitCode: number, facts: { beforeOutput?: boolean; killed?: boolean } = {}) => ({
  kind: 'exit',
  exitCode,
  beforeOutput: false,
  killed: false,
  ...facts
})

export function watch(pty: PtyHandle) {
  const output: string[] = []
  const exits: PtyExit[] = []
  pty.onData((data) => output.push(data))
  pty.onExit((exit) => exits.push(exit))
  return { output, exits }
}

/** Lässt wartende `then` laufen. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
