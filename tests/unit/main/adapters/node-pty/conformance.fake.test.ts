import { afterEach } from 'vitest'
import { fakePty, type FakePty } from '../../../../fakes/pty'
import type { PtyHandle } from '../../../../../src/main/ports/pty'
import { describeConformance, type ConformanceDriver, type ConformanceProgram } from '../../../../pty/conformance'

/** Der `FakePty` nach den abstrakten Programmen der Suite gesteuert: so sieht der Rest der App einen Adapter. */
function script(pty: FakePty, program: ConformanceProgram, size: () => [number, number]): void {
  const later = (action: () => void, ms = 0): void => void setTimeout(action, ms)
  switch (program.kind) {
    case 'exit':
      later(() => pty.exit({ code: program.code }))
      break
    case 'print':
      later(() => {
        pty.output(program.text)
        pty.exit({ code: program.code })
      })
      break
    case 'split-utf8':
      later(() => {
        for (const char of program.text) pty.output(char)
        pty.exit({ code: 0 })
      })
      break
    case 'stubborn':
      later(() => pty.output('ready'))
      break
    case 'size-report':
      later(() => {
        const [cols, rows] = size()
        pty.output(`${rows} ${cols}\r\n`)
        pty.exit({ code: 0 })
      }, 30)
      break
    case 'missing':
      later(() => pty.exit({ code: 1 }))
      break
    default:
  }
}

const open: Array<() => void> = []
afterEach(() => open.splice(0).forEach((cleanup) => cleanup()))

const driver: ConformanceDriver = {
  start(program, cols, rows) {
    let current: [number, number] = [cols, rows]
    const pty = fakePty(
      { file: 'fake', args: [], cwd: '/', env: {}, cols, rows },
      {
        startedAtOnce: program.kind !== 'missing',
        onKill(target, mode) {
          // Ein Programm, das hangup und terminate ignoriert, endet nur durch force.
          if (program.kind !== 'stubborn' || mode === 'force') target.exit()
        }
      }
    )
    script(pty, program, () => current)
    const handle: PtyHandle = {
      started: pty.started,
      write(text) {
        pty.write(text)
        if (program.kind === 'echo-input') pty.output(text)
      },
      resize(c, r) {
        if (!pty.exited) current = [c, r]
        pty.resize(c, r)
      },
      kill: (mode) => pty.kill(mode),
      onData: (listener) => pty.onData(listener),
      onExit: (listener) => pty.onExit(listener)
    }
    const cleanup = (): void => pty.exit()
    open.push(cleanup)
    return { pty: handle, cleanup }
  }
}

describeConformance('PtyPort-Konformität: FakePty', driver)
