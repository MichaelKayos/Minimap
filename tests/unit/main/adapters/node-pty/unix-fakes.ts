/** node-pty als Fake für die Tests des Unix-Adapters (`unix.test.ts`, `unix.tree.test.ts`). */
import { EventEmitter } from 'node:events'
import type { PtyProcessTree } from '@src/main/ports/pty'
import type { NodePtySpawn } from '@src/main/adapters/node-pty/unix'

/** node-pty, wie der Adapter es sieht: was ankam, und Ereignisse auf Zuruf. */
export function fakeNodePty(options: { resizeThrows?: boolean; killThrows?: boolean } = {}) {
  const events = new EventEmitter()
  const calls: {
    spawn: unknown[]
    kill: Array<string | undefined>
    write: string[]
    resize: Array<[number, number]>
    flow: string[]
  } = { spawn: [], kill: [], write: [], resize: [], flow: [] }
  const spawn: NodePtySpawn = (...args) => {
    calls.spawn.push(args)
    return {
      write: (data: string | Buffer) => void calls.write.push(String(data)),
      resize(cols: number, rows: number) {
        if (options.resizeThrows) throw new Error('kaputt')
        calls.resize.push([cols, rows])
      },
      pause: () => void calls.flow.push('pause'),
      resume: () => void calls.flow.push('resume'),
      kill(signal?: string) {
        if (options.killThrows) throw new Error('ESRCH')
        calls.kill.push(signal)
      },
      onData: (listener: (data: string) => void) => {
        events.on('data', listener)
        return { dispose: () => void events.off('data', listener) }
      },
      onExit: (listener: (exit: { exitCode: number; signal?: number }) => void) => {
        events.on('exit', listener)
        return { dispose: () => void events.off('exit', listener) }
      }
    }
  }
  return { spawn, calls, emit: (name: 'data' | 'exit', value: unknown) => events.emit(name, value) }
}

export const request = {
  file: '/bin/claude',
  args: ['attach', 'abc'],
  cwd: '/projekt',
  env: { LANG: 'de_DE.UTF-8' },
  cols: 80,
  rows: 24,
  tree: 'descendants' as PtyProcessTree
}
