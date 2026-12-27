/**
 * Die Konformitätssuite gegen den Unix-Adapter (`unixPty`) mit einer Schleife
 * statt node-pty (architecture/58): `spawn` startet ein geskriptetes Programm
 * (`tests/pty/scripted.ts`), das sich verhält wie node-pty. Läuft in
 * `npm run check`; gegen echtes node-pty läuft dieselbe Suite in
 * `conformance.unix.pty.test.ts`.
 */
import { describeConformance, type ConformanceDriver } from '@tests/pty/conformance'
import { scriptedProcess, type ProgramSignal } from '@tests/pty/scripted'
import type { ConformanceProgram } from '@tests/pty/programs'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'

const log = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} }

const SIGNALS: Record<string, ProgramSignal> = { SIGHUP: 'hangup', SIGTERM: 'terminate', SIGKILL: 'force' }

const driver: ConformanceDriver = {
  open() {
    const workDir = '/arbeits ordner'
    /** Das Programm des Terminals, das gerade startet, und wohin seine rohen Kills gehen. */
    let next: { program: ConformanceProgram; kills: string[] } | undefined
    const spawn: NodePtySpawn = (_file, args, options) => {
      if (!next) throw new Error('Kein Programm für spawn')
      const { program, kills } = next
      const process = scriptedProcess(program, {
        args,
        cwd: options.cwd ?? '',
        env: (options.env ?? {}) as Record<string, string>,
        cols: options.cols ?? 0,
        rows: options.rows ?? 0
      })
      return {
        write: (data: string | Buffer) => process.write(String(data)),
        resize: (cols: number, rows: number) => process.resize(cols, rows),
        pause: () => process.pause(),
        resume: () => process.resume(),
        kill(signal?: string) {
          kills.push(signal ?? 'SIGHUP')
          const mapped = SIGNALS[signal ?? 'SIGHUP']
          if (mapped) process.signal(mapped)
        },
        onData: (listener: (data: string) => void) => (process.onData(listener), { dispose() {} }),
        onExit: (listener: (exit: { exitCode: number; signal?: number }) => void) => (
          process.onExit(listener),
          { dispose() {} }
        )
      }
    }
    const port = unixPty(log, spawn)
    return {
      workDir,
      spawn(program, cols, rows, tree) {
        const kills: string[] = []
        next = { program, kills }
        const args = program.kind === 'show-launch' ? program.args : []
        const env = program.kind === 'show-launch' ? { MINIMAP_PROBE: program.probe } : {}
        const pty = port.spawn({ file: program.kind, args, cwd: workDir, env, cols, rows, tree })
        next = undefined
        return { pty, rawKills: kills }
      },
      shutdown: () => port.shutdown(),
      beginQuit: () => port.beginQuit(),
      cleanup: () => port.shutdown()
    }
  }
}

describeConformance('PtyPort-Konformität: Unix-Adapter über eine Schleife', driver)
