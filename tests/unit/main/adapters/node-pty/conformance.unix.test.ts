/**
 * Die Konformitätssuite gegen den Unix-Adapter (`unixPty`) mit einer Schleife
 * statt node-pty (technik/115): `spawn` startet ein geskriptetes Programm
 * (`tests/pty/scripted.ts`), das sich verhält wie node-pty. Läuft in
 * `npm run check`; gegen echtes node-pty läuft dieselbe Suite in
 * `conformance.unix.pty.test.ts`. Die Prozessliste der Sitzung (`session.ts`)
 * bildet der Treiber nach: je Terminal sein Prozess, bei `tree` dazu das Kind.
 */
import { describeConformance, type ConformanceDriver } from '@tests/pty/conformance'
import { scriptedProcess, treeChildOf, type ProgramSignal } from '@tests/pty/scripted'
import type { ConformanceProgram } from '@tests/pty/programs'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import type { ProcessRow, SessionProcesses } from '@src/main/adapters/node-pty/session'

const log = { error: () => {}, info: () => {} }

const SIGNALS: Record<string, ProgramSignal> = { SIGHUP: 'hangup', SIGTERM: 'terminate', SIGKILL: 'force' }

const driver: ConformanceDriver = {
  open() {
    const workDir = '/arbeits ordner'
    /** Das Programm des Terminals, das gerade startet, und wohin seine rohen Kills gehen. */
    let next: { program: ConformanceProgram; kills: string[] } | undefined
    /** Die lebenden Prozesse: jedes Terminal und jedes Kind von `tree`, je mit seiner Zeile in der Prozessliste. */
    const living = new Map<number, ProcessRow & { end(): void }>()
    const rows = (): ProcessRow[] => [...living.values()].map(({ end: _end, ...row }) => row)
    const processes: SessionProcesses = {
      list: () => Promise.resolve(rows()),
      listNow: rows,
      // SIGHUP an eine Gruppe erreicht nur das Kind von `tree`, und es ignoriert SIGHUP; das Terminal hat schon SIGKILL.
      signal: (pid, signal) => void (signal === 'SIGKILL' && living.get(pid)?.end())
    }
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
      const { pid } = process
      living.set(pid, { pid, parent: 1, group: pid, session: pid, end: () => process.signal('force') })
      process.onExit(() => living.delete(pid))
      if (program.kind === 'tree') {
        const child = treeChildOf(pid)
        living.set(child, { pid: child, parent: pid, group: pid, session: pid, end: () => living.delete(child) })
      }
      return {
        pid,
        write: (data: string | Buffer) => process.write(String(data)),
        resize: (cols: number, rows: number) => process.resize(cols, rows),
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
    const port = unixPty(log, spawn, { processes, wait: () => Promise.resolve() })
    return {
      workDir,
      spawn(program, cols, rows) {
        const kills: string[] = []
        next = { program, kills }
        const args = program.kind === 'show-launch' ? program.args : []
        const env = program.kind === 'show-launch' ? { MINIMAP_PROBE: program.probe } : {}
        const pty = port.spawn({ file: program.kind, args, cwd: workDir, env, cols, rows })
        next = undefined
        return { pty, rawKills: kills }
      },
      shutdown: () => port.shutdown(),
      beginQuit: () => port.beginQuit(),
      alive: (pid) => living.has(pid),
      cleanup: () => port.shutdown()
    }
  }
}

describeConformance('PtyPort-Konformität: Unix-Adapter über eine Schleife', driver)
