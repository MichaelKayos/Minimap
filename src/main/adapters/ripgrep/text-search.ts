/**
 * Adapter für den Port `TextSearch` mit ripgrep (suche/06, ADR 0021): die Textsuche der Oberfläche und des Chats
 * lokaler Modelle. Den Prozess führt `process.ts`.
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { TextLineMatch } from '../../../shared/text-search'
import type { TextSearch, TextSearchEnd, TextSearchRun } from '../../ports/text-search'
import { ripgrepPath, runProgram } from './process'
import { readRipgrepLine } from './ripgrep-lines'

/** Größere Dateien durchsucht ripgrep nicht. */
const MAX_FILE_SIZE = '4M'

/**
 * Die Tickets: Minimap durchsucht sie immer, auch wenn `.gitignore` sie oder
 * ihre Dateien (`*.md`) ausschließt (Q23). Ein eigener Lauf von ripgrep ohne
 * Ignore-Dateien, vor dem übrigen Ordner.
 */
const TICKETS = '.scratch'

/** Die Nachrichten der Agent Inbox, nur im Wurzelordner (Muster mit `/`: vom Wurzelordner aus). */
const CHATS = '.minimap/chats'

const inTickets = (scope: string): boolean => scope === TICKETS || scope.startsWith(`${TICKETS}/`)

/** Ein Lauf von ripgrep: die Tickets ohne Ignore-Dateien oder der übrige Ordner mit ihnen. */
type Part = 'tickets' | 'rest'

/**
 * Die Argumente für ripgrep: feste Zeichenkette, Groß/klein egal, JSON, versteckte
 * Dateien. Die Tickets ohne jede Ignore-Datei (`.gitignore`, `.ignore`, `.rgignore`,
 * auch aus Elternordnern); der übrige Ordner beachtet sie, auch außerhalb von Git,
 * und lässt `.scratch` im Wurzelordner aus, das der erste Lauf schon sucht.
 */
function ripgrepArgs(
  { query, perFile, scope }: Pick<TextSearchRun, 'query' | 'perFile' | 'scope'>,
  part: Part
): string[] {
  return [
    '--json',
    '--no-config',
    '--hidden',
    ...(part === 'tickets' ? ['--no-ignore'] : ['--no-require-git', '--glob', `!/${TICKETS}`]),
    '--fixed-strings',
    '--ignore-case',
    '--glob',
    '!.git',
    '--glob',
    '!node_modules',
    // Die Chats der Inbox sucht die Oberfläche selbst (suche/08); seit V2 können sie im Repository liegen.
    '--glob',
    `!${CHATS}`,
    '--max-count',
    String(perFile),
    '--max-filesize',
    MAX_FILE_SIZE,
    '--regexp',
    query,
    '--',
    // Einen ausdrücklich genannten Ordner sucht ripgrep ganz, auch gegen die Globs und `.gitignore` darüber.
    scope ?? (part === 'tickets' ? TICKETS : '.')
  ]
}

/** Startet einen Lauf von ripgrep in `run.root` und liest seine Ausgabe, bis er endet oder abgebrochen wird. */
async function runPart(
  program: string,
  run: TextSearchRun,
  part: Part,
  found: (matches: readonly TextLineMatch[]) => void
): Promise<TextSearchEnd> {
  let summary = false
  const exit = await runProgram(program, ripgrepArgs(run, part), run, (text) => {
    const message = readRipgrepLine(text, run.lineLength)
    if (message?.kind === 'summary') summary = true
    else if (message) found([message.match])
  })
  if ('reason' in exit) return exit
  if ('aborted' in exit) return { complete: false }
  // 0: Treffer, 1: keine Treffer, 2: Fehler; mit `summary` lief die Suche trotzdem durch.
  return exit.code === 0 || exit.code === 1 || summary ? { complete: true } : { reason: 'failed' }
}

/**
 * Startet ripgrep: erst die Tickets, wenn es den Ordner gibt, dann den übrigen
 * Ordner. Nacheinander, damit die Tickets vorn stehen und ein Abbruch (auch an
 * der Grenze der Treffer) nur einen laufenden Prozess beenden muss.
 */
export async function runRipgrep(
  program: string,
  run: TextSearchRun,
  found: (matches: readonly TextLineMatch[]) => void
): Promise<TextSearchEnd> {
  // Ein Lauf unter `scope`; in den Tickets ohne Ignore-Dateien wie sonst.
  if (run.scope !== undefined) return runPart(program, run, inTickets(run.scope) ? 'tickets' : 'rest', found)
  if (existsSync(join(run.root, TICKETS))) {
    const tickets = await runPart(program, run, 'tickets', found)
    if ('reason' in tickets || !tickets.complete) return tickets
  }
  return runPart(program, run, 'rest', found)
}

/** Der Adapter: sucht das Programm bei jeder Suche, damit ein fehlendes Paket nur die Textsuche trifft. */
export const ripgrepTextSearch: TextSearch = {
  async search(run, found) {
    const program = await ripgrepPath()
    if (program === undefined) return { reason: 'rg-missing' }
    return runRipgrep(program, run, found)
  }
}
