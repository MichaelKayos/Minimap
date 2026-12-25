/**
 * Ein Prozess von ripgrep aus `@vscode/ripgrep` (ADR 0021), geteilt von der Textsuche der Oberfläche (`text-search.ts`)
 * und den Ordnerwerkzeugen eines Agenten (`folder-search.ts`). Die einzige Stelle, die das Paket kennt. Das Programm
 * liegt im Paket der App außerhalb des asar-Archivs (`asar.unpack` in electron-builder.yml); `rgPath` zeigt dort aber in
 * das Archiv.
 */
import { spawn, type ChildProcessByStdio } from 'node:child_process'
import { existsSync } from 'node:fs'
import { sep } from 'node:path'
import type { Readable } from 'node:stream'
import type { Refused } from '../../../shared/file-problem'
import type { TextSearchFailure } from '../../../shared/text-search'

/** Eine Zeile der Ausgabe, die länger ist, fällt weg (etwa eine Fundstelle in einer gebündelten Datei). */
const MAX_OUTPUT_LINE = 1_000_000
/** So viel der Fehlerausgabe bleibt stehen, vom Anfang: Dort steht ein falsches Muster. */
const MAX_PROBLEM = 4096

/** Der Pfad zum Programm im Paket: aus `app.asar` wird `app.asar.unpacked`. */
export function unpackedPath(path: string): string {
  return path.replace(`${sep}app.asar${sep}`, `${sep}app.asar.unpacked${sep}`)
}

/** Wo das Programm liegt; nichts, wenn das Paket für dieses System fehlt. */
export async function ripgrepPath(): Promise<string | undefined> {
  try {
    const { rgPath } = await import('@vscode/ripgrep')
    return unpackedPath(rgPath)
  } catch {
    return undefined
  }
}

/** Teilt die Ausgabe in Zeilen; eine überlange fällt weg, statt den Speicher zu füllen. */
function lineSplitter(line: (text: string) => void): (text: string) => void {
  let rest = ''
  let skipping = false
  return (text) => {
    const parts = (rest + text).split('\n')
    rest = parts.pop() ?? ''
    for (const part of parts) {
      if (!skipping) line(part)
      skipping = false
    }
    if (rest.length > MAX_OUTPUT_LINE) {
      rest = ''
      skipping = true
    }
  }
}

/**
 * Warum ripgrep nicht startete: Fehlt der Ordner der Suche, meldet Node dasselbe
 * `ENOENT` wie für ein fehlendes Programm; dann lief die Suche und scheiterte.
 */
function spawnFailure(error: NodeJS.ErrnoException, program: string, root: string): TextSearchFailure {
  if (error.code !== 'ENOENT' && error.code !== 'EACCES') return 'failed'
  return existsSync(program) && !existsSync(root) ? 'failed' : 'rg-missing'
}

/** Wie der Prozess endete; `problem` ist der Anfang seiner Fehlerausgabe. */
export type RipgrepExit = { code: number | null; problem: string } | { aborted: true } | Refused<TextSearchFailure>

/** Startet ripgrep in `root`, gibt jede Zeile seiner Ausgabe an `line` und wartet, bis er endet oder abbricht. */
export function runProgram(
  program: string,
  args: readonly string[],
  { root, signal }: { root: string; signal: AbortSignal },
  line: (text: string) => void
): Promise<RipgrepExit> {
  if (signal.aborted) return Promise.resolve({ aborted: true })
  return new Promise((resolve) => {
    let child: ChildProcessByStdio<null, Readable, Readable>
    try {
      child = spawn(program, args, { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch {
      resolve({ reason: 'rg-missing' })
      return
    }
    let settled = false
    let problem = ''
    const finish = (exit: RipgrepExit): void => {
      if (settled) return
      settled = true
      signal.removeEventListener('abort', stop)
      resolve(exit)
    }
    const stop = (): void => {
      child.kill()
      finish({ aborted: true })
    }
    const split = lineSplitter((text) => {
      if (!signal.aborted && !settled) line(text)
    })
    child.stdout.setEncoding('utf8').on('data', (text: string) => {
      if (!settled) split(text)
    })
    // Fehler einzelner Dateien (etwa ohne Leserecht) stehen hier; sie beenden die Suche nicht.
    child.stderr.setEncoding('utf8').on('data', (text: string) => {
      if (problem.length < MAX_PROBLEM) problem = (problem + text).slice(0, MAX_PROBLEM)
    })
    child.once('error', (error: NodeJS.ErrnoException) => finish({ reason: spawnFailure(error, program, root) }))
    child.once('close', (code) => finish({ code, problem }))
    signal.addEventListener('abort', stop, { once: true })
  })
}
