/**
 * Die Konformitätssuite gegen das Fake-PTY (`tests/fakes/pty.ts`): Es ist nur
 * ein Ersatz für die Adapter, wenn es dieselben Fälle besteht (technik/115).
 */
import { fakePtyPort, type FakePty } from '@tests/fakes/pty'
import { describeConformance, type ConformanceDriver } from '@tests/pty/conformance'
import { byKind, launchReport, treeReport, type ConformanceProgram, type ProgramHandlers } from '@tests/pty/programs'

const later = (action: () => void, ms = 0): void => void setTimeout(action, ms)

/** Gibt `text` aus und endet mit `code`. */
const printAndExit = (pty: FakePty, text: string, code = 0): void => later(() => (pty.output(text), pty.exit({ code })))
const still = (): void => {}

/** Die erfundenen PIDs von `tree`: das Programm und sein Kind. */
const TREE_PIDS: [number, number] = [7001, 7002]

/** Das Fake-PTY nach den abstrakten Programmen der Suite gesteuert, über seine Teststeuerung. */
const scripts: ProgramHandlers<[FakePty], void> = {
  sleep: still,
  'echo-input': still,
  'never-starts': still,
  unopenable: (_program, pty) => pty.exit({ kind: 'open-failed', error: 'Simuliert' }),
  exit: (program, pty) => later(() => pty.exit({ code: program.code })),
  missing: (_program, pty) => later(() => pty.exit({ code: 1 })),
  print: (program, pty) => printAndExit(pty, program.text, program.code),
  repeat: (program, pty) => printAndExit(pty, program.text.repeat(program.times)),
  'split-utf8': (program, pty) => later(() => ([...program.text].forEach((char) => pty.output(char)), pty.exit())),
  cut({ text, at }, pty) {
    later(() => pty.output(text.slice(0, at)))
    later(() => (pty.output(text.slice(at)), pty.exit()), 20)
  },
  stubborn: (_program, pty) => later(() => pty.output('ready')),
  tree: (_program, pty) => later(() => pty.output(treeReport(...TREE_PIDS))),
  'size-report': (_program, pty) =>
    later(() => {
      const [cols, rows] = pty.resized.at(-1) ?? [pty.request.cols, pty.request.rows]
      pty.output(`${rows} ${cols}\r\n`)
      pty.exit()
    }, 30),
  'show-launch'(_program, pty) {
    const { args, cwd, env } = pty.request
    printAndExit(pty, launchReport(args, cwd, env['MINIMAP_PROBE'] ?? ''))
  }
}

const driver: ConformanceDriver = {
  open() {
    const workDir = '/fake/arbeits ordner'
    const programs = new Map<FakePty, ConformanceProgram>()
    const rawKills = new Map<FakePty, string[]>()
    /** Die lebenden Prozesse von `tree`; force beendet beide, wie der Port es zusagt. */
    const living = new Set<number>()
    const ports = fakePtyPort({
      startedAtOnce: false,
      onKill(pty, mode) {
        rawKills.get(pty)?.push(mode)
        if (programs.get(pty)?.kind === 'tree' && mode === 'force') TREE_PIDS.forEach((pid) => living.delete(pid))
        // Ein Programm, das hangup und terminate ignoriert, endet nur durch force.
        if (programs.get(pty)?.kind !== 'stubborn' || mode === 'force') later(() => pty.exit())
      },
      onWrite(pty, text) {
        if (programs.get(pty)?.kind === 'echo-input') later(() => pty.output(text))
      }
    })
    return {
      workDir,
      spawn(program, cols, rows) {
        const args = program.kind === 'show-launch' ? program.args : []
        const env = program.kind === 'show-launch' ? { MINIMAP_PROBE: program.probe } : {}
        ports.port.spawn({ file: program.kind, args, cwd: workDir, env, cols, rows })
        const pty = ports.last()
        const kills: string[] = []
        programs.set(pty, program)
        rawKills.set(pty, kills)
        if (program.kind !== 'unopenable') pty.start()
        if (program.kind === 'tree') TREE_PIDS.forEach((pid) => living.add(pid))
        byKind(scripts, program, pty)
        return { pty, rawKills: kills }
      },
      // Wie der Port es zusagt: shutdown beendet die Sitzungen hart.
      shutdown: () => (ports.port.shutdown(), living.clear()),
      beginQuit: () => ports.port.beginQuit(),
      alive: (pid) => living.has(pid),
      cleanup: () => ports.spawned.forEach((pty) => pty.exit())
    }
  }
}

describeConformance('PtyPort-Konformität: FakePty', driver)
