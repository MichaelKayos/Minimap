/**
 * Die Konformitätssuite gegen echtes node-pty unter macOS und Linux. Nicht Teil
 * von `npm run check`, sondern von `npm run test:pty` (`vitest.pty.config.ts`):
 * Sie startet echte Prozesse (`/bin/sh`, `/bin/cat`, `sleep`).
 */
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn as spawnNodePty } from 'node-pty'
import { describeConformance, type ConformanceDriver } from '@tests/pty/conformance'
import { byKind, type ConformanceProgram, type ProgramHandlers } from '@tests/pty/programs'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'

const log = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} }

/** Die UTF-8-Bytes als Befehl für `printf`, jedes Byte oktal. */
const printfBytes = (bytes: Iterable<number>): string =>
  `printf '${[...bytes].map((byte) => `\\${byte.toString(8).padStart(3, '0')}`).join('')}'`

/** Wo `cut` die UTF-8-Bytes teilt: nach `at` UTF-16-Einheiten, mitten im Zeichen, wenn dort eines zerschnitten wird. */
function cutBytes(text: string, at: number): [Buffer, Buffer] {
  const bytes = Buffer.from(text, 'utf8')
  const high = text.charCodeAt(at - 1)
  const offset =
    high >= 0xd800 && high <= 0xdbff
      ? Buffer.byteLength(text.slice(0, at - 1)) + 2
      : Buffer.byteLength(text.slice(0, at))
  return [bytes.subarray(0, offset), bytes.subarray(offset)]
}

const sh = (script: string, ...args: string[]) => ({ file: '/bin/sh', args: ['-c', script, 'sh', ...args] })
const sleeping = () => sh('sleep 30')

/** Ignoriert hangup und terminate und läuft bis SIGKILL. */
const IGNORING = "trap '' HUP TERM; while :; do sleep 0.1; done"

/**
 * Startet `/bin/sh -c "$1"` in eigener Sitzung ohne Terminal (`detached`, unter
 * Unix `setsid`) und läuft weiter, taub für hangup und terminate. Über Node, weil
 * macOS kein `setsid` mitbringt.
 */
const DETACH = [
  "const child = require('node:child_process').spawn('/bin/sh', ['-c', process.argv[1]], { detached: true, stdio: 'ignore' })",
  "console.log('survivor ' + child.pid)",
  "for (const name of ['SIGHUP', 'SIGTERM']) process.on(name, () => {})",
  'setInterval(() => {}, 60000)'
].join('; ')

/**
 * `tree` (terminal/25): Mit `set -m` liegt der Hintergrundprozess in eigener
 * Gruppe wie ein Job einer interaktiven Shell, ohne in der Gruppe der Shell.
 * `orphan`: Die Klammer endet gleich, der Prozess hängt am Terminal ohne
 * Elternteil; die Wurzel läuft danach weiter, bis sie beendet wird.
 */
function tree(program: ConformanceProgram & { kind: 'tree' }) {
  const root = program.root === 'stubborn' ? "trap '' HUP TERM; " : ''
  const report = `printf 'survivor %s\\n' "$!"`
  switch (program.survivor) {
    case 'own-group':
      return sh(`set -m; sh -c "$1" & ${report}; ${root}wait`, IGNORING)
    case 'same-group':
      return sh(`sh -c "$1" & ${report}; ${root}wait`, IGNORING)
    case 'orphan':
      return sh(`( sh -c "$1" & ${report} ); ${root}while :; do sleep 0.1; done`, IGNORING)
    case 'detached':
      return sh(`"$2" -e "$3" "$1" & ${root}wait`, IGNORING, process.execPath, DETACH)
  }
}

/** Programm und Argumente je abstraktem Programm. Der Text kommt als Argument, nie in den Skripttext. */
const commands: ProgramHandlers<[], { file: string; args: string[] }> = {
  sleep: sleeping,
  // Ohne Helfer läuft never-starts nie; unopenable scheitert schon in spawn (siehe unten).
  'never-starts': sleeping,
  unopenable: sleeping,
  'echo-input': () => ({ file: '/bin/cat', args: [] }),
  exit: (program) => sh('exit "$1"', String(program.code)),
  print: (program) => sh('printf %s "$1"; exit "$2"', program.text, String(program.code)),
  repeat: (program) =>
    sh('i=0; while [ "$i" -lt "$2" ]; do printf %s "$1"; i=$((i+1)); done', program.text, String(program.times)),
  // Jedes Byte für sich, mit Pause, damit die Blockgrenze mitten im Zeichen liegt.
  'split-utf8': (program) =>
    sh([...Buffer.from(program.text, 'utf8')].map((byte) => `${printfBytes([byte])}; sleep 0.05`).join('; ')),
  cut(program) {
    const [first, rest] = cutBytes(program.text, program.at)
    return sh(`${printfBytes(first)}; sleep 0.1; ${printfBytes(rest)}`)
  },
  stubborn: () => sh("trap '' HUP TERM; printf ready; while :; do sleep 0.1; done"),
  'size-report': () => sh('sleep 0.3; stty size'),
  'show-launch': (program) =>
    sh('for a; do printf "[%s]" "$a"; done; printf "[%s][%s]" "$(pwd -P)" "$MINIMAP_PROBE"', ...program.args),
  missing: () => ({ file: '/nonexistent/minimap-pty-test', args: [] }),
  tree,
  child: () => sh(`sleep 30 & printf 'child %s\\n' "$!"; wait`)
}

/** Lebt der Prozess noch? Ein Zombie zählt als beendet (unter Linux aus /proc gelesen). */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
  } catch {
    return false
  }
  const stat = `/proc/${pid}/stat`
  return !existsSync(stat) || readFileSync(stat, 'utf8').split(') ')[1]?.[0] !== 'Z'
}

const driver: ConformanceDriver = {
  open() {
    // Mit Leerzeichen; `pwd -P` meldet den echten Pfad (unter macOS liegt /tmp in /private).
    const workDir = realpathSync(mkdtempSync(join(tmpdir(), 'minimap pty ')))
    /** Das Terminal, das gerade startet; alle rohen Terminals für das Aufräumen. */
    let next: { program: ConformanceProgram; kills: string[] } | undefined
    const raws: Array<ReturnType<NodePtySpawn>> = []
    const spawn: NodePtySpawn = (file, args, options) => {
      const launch = next
      // node-pty wirft unter Unix kaum; ein gescheitertes fork ist hier nachgestellt.
      if (launch?.program.kind === 'unopenable') throw new Error('Simuliert: fork scheitert')
      const raw = spawnNodePty(file, args, options)
      raws.push(raw)
      return {
        pid: raw.pid,
        write: (data: string | Buffer) => raw.write(data),
        resize: (cols: number, rows: number) => raw.resize(cols, rows),
        pause: () => raw.pause(),
        resume: () => raw.resume(),
        kill(signal?: string) {
          launch?.kills.push(signal ?? 'SIGHUP')
          raw.kill(signal)
        },
        onData: raw.onData,
        onExit: raw.onExit
      }
    }
    const port = unixPty(log, spawn)
    return {
      workDir,
      spawn(program, cols, rows, tree) {
        const kills: string[] = []
        next = { program, kills }
        const { file, args } = byKind(commands, program)
        const env: Record<string, string> = { PATH: process.env['PATH'] ?? '/usr/bin:/bin', LANG: 'C.UTF-8' }
        if (program.kind === 'show-launch') env['MINIMAP_PROBE'] = program.probe
        const pty = port.spawn({ file, args, cwd: workDir, env, cols, rows, tree })
        next = undefined
        return { pty, rawKills: kills }
      },
      shutdown: () => port.shutdown(),
      beginQuit: () => port.beginQuit(),
      tree: { values: true },
      processes: {
        alive,
        reap(pid) {
          try {
            process.kill(pid, 'SIGKILL')
          } catch {
            // Schon beendet.
          }
        }
      },
      cleanup() {
        // Was der Fall nicht beendet hat, endet hier hart, auch nach host-lost.
        for (const raw of raws) {
          try {
            raw.kill('SIGKILL')
          } catch {
            // Schon beendet.
          }
        }
        rmSync(workDir, { recursive: true, force: true })
      }
    }
  }
}

describeConformance('PtyPort-Konformität: node-pty unter Unix', driver, {
  skip: process.platform === 'win32' ? 'nur unter Unix: node-pty mit Prozessgruppen und Signalen' : undefined,
  processes: true,
  tree: true
})
