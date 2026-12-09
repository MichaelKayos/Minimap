/**
 * Die Konformitätssuite gegen echtes node-pty unter macOS und Linux. Nicht Teil
 * von `npm run check`, sondern von `npm run test:pty` (`vitest.pty.config.ts`):
 * Sie startet echte Prozesse (`/bin/sh`, `/bin/cat`, `sleep`).
 */
import { afterEach } from 'vitest'
import type { PtyHandle } from '../../../../../src/main/ports/pty'
import { describeConformance, type ConformanceDriver, type ConformanceProgram } from '../../../../pty/conformance'
import { unixPty } from '../../../../../src/main/adapters/node-pty/unix'

const log = { error: () => {}, info: () => {} }

/** Programm und Argumente je abstraktem Programm. Der Text kommt als Argument, nie in den Skripttext. */
function command(program: ConformanceProgram): { file: string; args: string[] } {
  const sh = (script: string, ...args: string[]) => ({ file: '/bin/sh', args: ['-c', script, 'sh', ...args] })
  switch (program.kind) {
    case 'sleep':
      return sh('sleep 30')
    case 'echo-input':
      return { file: '/bin/cat', args: [] }
    case 'exit':
      return sh('exit "$1"', String(program.code))
    case 'print':
      return sh('printf %s "$1"; exit "$2"', program.text, String(program.code))
    case 'split-utf8': {
      // Jedes Byte für sich, mit Pause, damit die Blockgrenze mitten im Zeichen liegt.
      const bytes = [...Buffer.from(program.text, 'utf8')]
      return sh(bytes.map((byte) => `printf '\\${byte.toString(8).padStart(3, '0')}'; sleep 0.05`).join('; '))
    }
    case 'stubborn':
      return sh("trap '' HUP TERM; printf ready; while :; do sleep 0.1; done")
    case 'size-report':
      return sh('sleep 0.3; stty size')
    case 'missing':
      return { file: '/nonexistent/minimap-pty-test', args: [] }
  }
}

const port = unixPty(log)
const open: Array<() => void> = []
afterEach(() => open.splice(0).forEach((cleanup) => cleanup()))

const driver: ConformanceDriver = {
  start(program, cols, rows) {
    const { file, args } = command(program)
    const pty: PtyHandle = port.spawn({
      file,
      args,
      cwd: '/',
      env: { PATH: process.env['PATH'] ?? '/usr/bin:/bin', LANG: 'C.UTF-8' },
      cols,
      rows
    })
    // Was der Test nicht beendet hat, endet hier hart; ein Ende danach ist ohne Wirkung.
    const cleanup = (): void => pty.kill('force')
    open.push(cleanup)
    return { pty, cleanup }
  }
}

describeConformance('PtyPort-Konformität: node-pty unter Unix', driver, process.platform === 'win32')
