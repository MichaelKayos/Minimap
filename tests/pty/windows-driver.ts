import { mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { ConformanceDriver } from './conformance'
import type { PtyHandle, PtyPort } from '../../src/main/ports/pty'
import { type ProgramHandlers, byKind } from './programs'

const script = (code: string, ...args: string[]) => ['-e', code, '--', ...args]
const sleep = () => script('setTimeout(()=>{},16000)')
const commands: ProgramHandlers<[], string[]> = {
  tree: ({ root, survivor }) => [resolve('tests/pty/windows-tree.cjs'), 'root', survivor, root],
  sleep,
  'echo-input': () => script('process.stdin.setRawMode(true);process.stdin.pipe(process.stdout)'),
  'never-starts': sleep,
  stubborn: sleep,
  exit: ({ code }) => script('process.exitCode=Number(process.argv[1])', String(code)),
  print: ({ text, code }) =>
    script('process.stdout.write(process.argv[1]);process.exitCode=Number(process.argv[2])', text, String(code)),
  repeat: ({ text, times }) =>
    script('process.stdout.write(process.argv[1].repeat(Number(process.argv[2])))', text, String(times)),
  'show-launch': ({ args }) =>
    script(
      "process.stdout.write([ ...process.argv.slice(1),process.cwd(),process.env.MINIMAP_PROBE ].map(s=>'['+s+']').join(''))",
      ...args
    ),
  'size-report': () =>
    script("setTimeout(()=>process.stdout.write(process.stdout.rows+' '+process.stdout.columns),300)"),
  'split-utf8': ({ text }) =>
    script(
      'const bytes=Buffer.from(process.argv[1]);bytes.forEach((v,i)=>setTimeout(()=>process.stdout.write(Buffer.from([v])),i*50))',
      text
    ),
  cut: ({ text, at }) => {
    const high = text.charCodeAt(at - 1)
    const split =
      high >= 0xd800 && high <= 0xdbff
        ? Buffer.byteLength(text.slice(0, at - 1)) + 2
        : Buffer.byteLength(text.slice(0, at))
    return script(
      'const bytes=Buffer.from(process.argv[1]);const i=Number(process.argv[2]);process.stdout.write(bytes.subarray(0,i));setTimeout(()=>process.stdout.write(bytes.subarray(i)),100)',
      text,
      String(split)
    )
  },
  missing: () => [],
  unopenable: () => [],
  // Das Kind startet erst nach einer Sekunde: Ein Kind aus den ersten Millisekunden gehört nicht zum Job (ADR 0018).
  child: () =>
    script(
      "setTimeout(()=>{const c=require('node:child_process').spawn(process.execPath,['-e','setTimeout(()=>{},16000)'],{stdio:'ignore'});process.stdout.write('child '+c.pid+'\\r\\n')},1000);setTimeout(()=>{},16000)"
    )
}

// Nur den von ConPTY selbst gelieferten Rahmen abziehen. Keine weiteren
// Steuerzeichen entfernen und keine Stücke zusammenfügen (UTF-16-Grenzen).
function programOutput(pty: PtyHandle): PtyHandle {
  const prefix = '\u001b[1t\u001b[?1004h\u001b[?9001h'
  const suffix = '\u001b[?1004l\u001b[?9001l'
  return {
    ...pty,
    onData: (listener) =>
      pty.onData((data) => {
        const output = data.startsWith(prefix) ? data.slice(prefix.length) : data
        listener(output.endsWith(suffix) ? output.slice(0, -suffix.length) : output)
      })
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ESRCH') return false
    throw error
  }
}

// Die PID steht erst nach dem Start fest. Der Test soll die Zusage für
// Prozesse im Job messen, außerhalb der Startlücke aus ADR 0018.
function startTree(pty: PtyHandle, dir: string, detached: boolean) {
  const listener = pty.onData((data) => {
    if (data.includes('root')) {
      void pty.tree().then((list) => {
        if (list) writeFileSync(join(dir, 'start'), '')
      })
    }
    if (!data.includes('child')) return
    listener.dispose()
    void pty.tree().then((list) => {
      // detached hat zusätzlich einen lebenden Zwischenprozess.
      const nodes = list?.filter(({ command }) => command.toLowerCase() === 'node.exe')
      if (nodes?.length === (detached ? 2 : 1)) writeFileSync(join(dir, 'listed'), '')
    })
  })
}

export function windowsDriver(
  node: string,
  port: PtyPort,
  rawKills: readonly string[],
  shutdown: () => void,
  crash: () => void
): ConformanceDriver {
  return {
    open() {
      const workDir = mkdtempSync(join(import.meta.dirname, '..', 'minimap pty '))
      return {
        workDir,
        spawn(program, cols, rows, tree) {
          const file = program.kind === 'missing' || program.kind === 'unopenable' ? join(workDir, 'fehlt.exe') : node
          const env: Record<string, string> = { SystemRoot: process.env['SystemRoot']! }
          if (program.kind === 'show-launch') env['MINIMAP_PROBE'] = program.probe
          const pty = port.spawn({ file, args: byKind(commands, program), env, cols, rows, tree, cwd: workDir })
          if (program.kind === 'tree') startTree(pty, workDir, program.survivor === 'detached')
          return { pty: programOutput(pty), rawKills }
        },
        beginQuit: () => port.beginQuit(),
        shutdown,
        helper: {
          crash,
          passStartLimit() {
            throw new Error('Nur in der Schleife')
          }
        },
        processes: { alive, reap() {} },
        // CPU und Speicher bringt erst terminal/75.
        tree: { values: false },
        cleanup() {
          // Windows sperrt das Arbeitsverzeichnis bis zum tatsächlichen Ende.
          // Vitest entfernt es nach Electron gemeinsam mit dem Testprofil.
          writeFileSync(join(workDir, 'stop'), '')
        }
      }
    }
  }
}
