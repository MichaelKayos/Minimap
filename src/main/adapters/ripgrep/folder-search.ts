/**
 * Adapter für den Port `FolderSearch` mit ripgrep (agent-inbox/17): Dateien nach Muster und Zeilen nach regulärem
 * Ausdruck für die Ordnerwerkzeuge eines Agenten.
 */
import type { FolderSearch, FolderSearchEnd } from '../../ports/folder-search'
import { ripgrepPath, runProgram, type RipgrepExit } from './process'
import { entryPathOf, readRipgrepLine } from './ripgrep-lines'

/** Größere Dateien durchsucht ripgrep nicht. */
const MAX_FILE_SIZE = '4M'

/** Das Muster des Modells steht vor den Ausnahmen: Bei ripgrep gilt das letzte passende. */
const globs = (own: string | undefined): string[] => [
  ...(own === undefined ? [] : [`--glob=${own}`]),
  '--glob=!.git',
  '--glob=!node_modules'
]

const common = ['--no-config', '--hidden']

/** 0: Funde, 1: keine, 2: Fehler, etwa eine unlesbare Datei; ein falsches Muster nennt ripgrep beim Namen. */
function endOf(exit: RipgrepExit, ran: boolean): FolderSearchEnd {
  if ('reason' in exit) return exit
  if ('aborted' in exit) return { complete: false }
  if (exit.code === 0 || exit.code === 1 || ran) return { complete: true }
  return {
    reason: /regex parse error|error parsing glob|invalid glob/i.test(exit.problem) ? 'invalid-pattern' : 'failed'
  }
}

export const ripgrepFolderSearch: FolderSearch = {
  async files(run, found) {
    const program = await ripgrepPath()
    if (program === undefined) return { reason: 'rg-missing' }
    const args = ['--files', ...common, '--no-ignore', '--sort=path', ...globs(run.glob), '--', run.scope ?? '.']
    let any = false
    const exit = await runProgram(program, args, run, (line) => {
      any = true
      found([entryPathOf(line.replace(/\r$/, ''))])
    })
    return endOf(exit, any)
  },
  async lines(run, found) {
    const program = await ripgrepPath()
    if (program === undefined) return { reason: 'rg-missing' }
    const args = [
      '--json',
      ...common,
      '--no-require-git',
      ...(run.ignoreCase ? ['--ignore-case'] : []),
      ...globs(run.glob),
      `--max-count=${run.perFile}`,
      `--max-filesize=${MAX_FILE_SIZE}`,
      `--regexp=${run.pattern}`,
      '--',
      run.scope ?? '.'
    ]
    let summary = false
    const exit = await runProgram(program, args, run, (line) => {
      const message = readRipgrepLine(line, run.lineLength)
      if (message?.kind === 'summary') summary = true
      else if (message) found([message.match])
    })
    return endOf(exit, summary)
  }
}
