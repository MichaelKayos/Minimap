/**
 * Das Board des Projekts für die Befehle: Bereiche, Tickets und Spalten nach denselben Regeln wie in der App
 * (`board-folders.ts`, `markdown.ts`, `board.ts` in `src/shared/workflow/`).
 *
 * Anders als die App kürzt das Kit nicht auf 500 Bereiche und 2000 Tickets je Bereich: Die Grenzen halten das Fenster
 * bedienbar; hier wäre eine stille Kürzung eine falsche Antwort.
 */
import { childEntry, ROOT_ENTRY, type EntryPath } from '../../src/shared/brands'
import { ENVIRONMENT_FILE } from '../../src/shared/environment-file/model'
import { readEnvironmentText } from '../../src/shared/environment-file/read'
import { isArchived, isClosed, columnOf, openBlockers } from '../../src/shared/workflow/board'
import { areaFolders, featureShape, ticketFiles } from '../../src/shared/workflow/board-folders'
import { defaultConfig } from '../../src/shared/workflow/config'
import { featureInfo, readTicket, ticketLocation } from '../../src/shared/workflow/markdown'
import { REPO_CONFIG_PATH, type Ticket, type WorkflowConfig } from '../../src/shared/workflow/model'
import { relativePath } from '../../src/shared/workflow/paths'
import { parseRepoConfig } from '../../src/shared/workflow/repo-config'
import type { Answer, Misuse, Need } from './command'
import type { Problem, ProjectFiles } from './files'

/** Die Spalten ab Werk, wie sie die App auf Deutsch nennt (ein Test vergleicht); der Katalog selbst käme ganz ins Bündel. */
export const DEFAULT_COLUMNS = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

/** Ein Bereich (im Code der App `Feature`). */
interface Area {
  id: string
  title: string
  /** Eingestellt (`Status: sunset` in `spec.md`). */
  sunset: boolean
}

export interface Board {
  config: WorkflowConfig
  /** Woher die Spalten kommen: aus `.minimap/workflow.json` oder die Vorgabe. */
  source: 'project' | 'default'
  /** Der Basisordner. */
  root: EntryPath
  areas: Area[]
  tickets: Ticket[]
  /** Dass der vorgegebene Basisordner fehlt, wenn das kein Problem ist; Zeilen für den Text, sonst leer. */
  emptyNote: string[]
  problems: Problem[]
  needsMinimap: Need[]
}

const LOCAL_COLUMNS: Need = {
  what: 'board-config',
  name: 'Eigene Spalten',
  why: 'ohne lesbare .minimap/workflow.json stehen sie nur in den Einstellungen der App; gezeigt ist die Vorgabe'
}

function readConfig(files: ProjectFiles): Pick<Board, 'config' | 'source' | 'problems'> {
  const config = defaultConfig(DEFAULT_COLUMNS, '', '', '')
  const read = files.text(REPO_CONFIG_PATH)
  if ('reason' in read) {
    const problems = read.reason === 'missing' ? [] : [{ file: REPO_CONFIG_PATH, reason: read.reason }]
    return { config, source: 'default', problems }
  }
  const parsed = parseRepoConfig(read.text, config)
  return parsed.kind === 'ok'
    ? { config: parsed.config, source: 'project', problems: [] }
    : { config, source: 'default', problems: [{ file: REPO_CONFIG_PATH, reason: parsed.problem }] }
}

/** Die Einträge eines Ordners; ein Verweis auf eine Datei an seiner Stelle ist kein Problem, sondern kein Ordner. */
function entriesOf(files: ProjectFiles, path: EntryPath, problems: Problem[]) {
  const read = files.entries(path)
  if (!('reason' in read)) return read
  if (read.reason !== 'not-folder') problems.push({ file: path, reason: read.reason })
  return undefined
}

/** Der Text einer Datei, die in der Auflistung stand. */
function textOf(files: ProjectFiles, path: EntryPath, problems: Problem[]): string | undefined {
  const read = files.text(path)
  if ('text' in read) return read.text
  problems.push({ file: path, reason: read.reason })
  return undefined
}

/** Ein Ticket aus `issues/`; `undefined` ohne gültigen Pfad, lesbaren Text oder Ticket darin. */
function ticketIn(files: ProjectFiles, issues: EntryPath, name: string, problems: Problem[]): Ticket | undefined {
  const path = childEntry(issues, name)
  const text = path && textOf(files, path, problems)
  return path && text !== undefined ? readTicket(path, text, '') : undefined
}

/** Liest einen Bereich in `board`; ein Ordner ohne `spec.md`, `map.md` und `issues/` ist keiner. */
function readArea(files: ProjectFiles, folder: EntryPath, id: string, board: Board): void {
  const { problems } = board
  const entries = entriesOf(files, folder, problems)
  if (!entries) return
  const issues = childEntry(folder, 'issues')
  const issueEntries = entries.folders.includes('issues') ? entriesOf(files, issues, problems) : undefined
  const shape = featureShape(entries, issueEntries)
  if (!shape) return
  const spec = shape.hasSpec ? textOf(files, childEntry(folder, 'spec.md'), problems) : undefined
  const { title, sunset } = featureInfo(id, spec)
  board.areas.push({ id, title, sunset })
  for (const name of ticketFiles(issueEntries)) {
    const ticket = ticketIn(files, issues, name, problems)
    if (ticket) board.tickets.push(ticket)
  }
}

/** Könnten die Tickets laut `ENVIRONMENT.md` woanders liegen? Auch eine unlesbare lässt das offen. */
function mayNameOtherFolder(files: ProjectFiles, root: EntryPath): boolean {
  const read = files.text(ENVIRONMENT_FILE)
  if ('reason' in read) return read.reason !== 'missing' || files.isLink(ENVIRONMENT_FILE)
  const parsed = readEnvironmentText(read.text)
  if (parsed.kind === 'problem' || parsed.invalid.includes('backlog')) return true
  const { backlog } = parsed.fields
  return backlog !== null && relativePath(backlog) !== root
}

/** Fehlt nur der vorgegebene Basisordner, ist das kein Problem; einer, den das Projekt selbst nennt, müsste da sein. */
const isFresh = (files: ProjectFiles, { root, source, problems }: Board, reason: Problem['reason']): boolean =>
  reason === 'missing' &&
  source === 'default' &&
  !problems.length &&
  ![root, REPO_CONFIG_PATH].some((path) => files.isLink(path)) &&
  !mayNameOtherFolder(files, root)

/** Liest das ganze Board; auch für einen Bereich, weil Blocker in anderen stehen können. */
export function readBoard(files: ProjectFiles): Board {
  const read = readConfig(files)
  const root = relativePath(read.config.root) ?? ROOT_ENTRY
  const board: Board = {
    ...read,
    root,
    areas: [],
    tickets: [],
    emptyNote: [],
    needsMinimap: read.source === 'default' ? [LOCAL_COLUMNS] : []
  }
  const base = files.entries(root)
  if ('reason' in base) {
    if (isFresh(files, board, base.reason)) board.emptyNote.push(`Keine Tickets gefunden: Der Ordner ${root} fehlt.`)
    else board.problems.push({ file: root, reason: base.reason })
    return board
  }
  for (const id of areaFolders(base)) {
    const folder = childEntry(root, id)
    if (folder !== undefined) readArea(files, folder, id, board)
  }
  return board
}

const isUnreadable = (board: Board, path: EntryPath | undefined): boolean =>
  board.problems.some(({ file }) => file === path)

/** Ließ sich der Ordner des Bereichs oder sein `issues/` nicht lesen? */
function areaUnreadable(board: Board, area: string): boolean {
  const folder = childEntry(board.root, area)
  return folder !== undefined && (isUnreadable(board, folder) || isUnreadable(board, childEntry(folder, 'issues')))
}

/** Gibt es zu dieser Nummer eine Datei, die sich nicht lesen ließ? */
export const ticketFileUnreadable = (board: Board, area: string, number: string): boolean =>
  board.problems.some(({ file }) => {
    const at = ticketLocation(file)
    return at?.feature === area && at.number === number
  })

/**
 * Die Antwort auf eine Angabe, zu der sich nichts fand. Kann Unlesbares der Grund sein, sagt sie das und nennt es
 * (Exit 1); sonst ist es ein falscher Aufruf. `what` mit Artikel im Akkusativ, `area` der Bereich, in dem die Angabe
 * läge (ohne ihn hängt sie nur an den Spalten), `hint` ein Satz zum falschen Aufruf.
 */
export function notFound(board: Board, what: string, area?: string, hint = ''): Answer | Misuse {
  const open =
    isUnreadable(board, REPO_CONFIG_PATH) ||
    (area !== undefined && (isUnreadable(board, board.root) || areaUnreadable(board, area)))
  if (!open) return { misuse: `${what.charAt(0).toUpperCase()}${what.slice(1)} gibt es nicht.${hint}` }
  const error = `Ob es ${what} gibt, ist offen: Nicht alles ließ sich lesen.`
  return { data: { error }, text: error, problems: board.problems, needsMinimap: board.needsMinimap }
}

/** Die Tickets eines Bereichs, ohne `area` alle; zu einem unbekannten Bereich die Antwort aus `notFound`. */
function ticketsIn(board: Board, area: string | undefined): Ticket[] | Answer | Misuse {
  if (area === undefined) return board.tickets
  if (!board.areas.some(({ id }) => id === area)) return notFound(board, `den Bereich „${area}“`, area)
  return board.tickets.filter(({ feature }) => feature === area)
}

/** Ein offener Blocker, wie die Befehle ihn ausgeben. */
interface BlockerInfo {
  /** `<bereich>/<nummer>`. */
  id: string
  /** Es gibt kein Ticket mit dieser Nummer. */
  missing: boolean
  /** Seine Datei, sein Bereich oder dessen `issues/` ist da, ließ sich aber nicht lesen; der Grund steht unter `problems`. */
  unreadable: boolean
  title?: string
  status?: string
}

/** Ein Ticket in einer Liste. */
export interface Card {
  /** `<bereich>/<nummer>`, die Angabe für `ticket`. */
  id: string
  title: string
  type: string
  status: string
  /** Die ID der Spalte; `null` für ein archiviertes Ticket, das auf keiner steht. */
  column: string | null
  path: string
  /** Offene, fehlende und unlesbare Abhängigkeiten; leer für ein geschlossenes oder archiviertes Ticket. */
  blockers: BlockerInfo[]
}

function blockerInfo({ feature, number, ticket }: ReturnType<typeof openBlockers>[number], board: Board): BlockerInfo {
  const unreadable = !ticket && (ticketFileUnreadable(board, feature, number) || areaUnreadable(board, feature))
  return {
    id: `${feature}/${number}`,
    missing: !ticket && !unreadable,
    unreadable,
    ...(ticket && { title: ticket.title, status: ticket.status })
  }
}

/** Macht aus Tickets Karten. Ein Klon kennt keine Worktrees, darum gilt der Stand im Ordner. */
export const cardsOf = (tickets: readonly Ticket[], board: Board): Card[] =>
  tickets.map((ticket) => ({
    id: `${ticket.feature}/${ticket.number}`,
    title: ticket.title,
    type: ticket.type,
    status: ticket.status,
    column: isArchived(ticket) ? null : columnOf(ticket, board.config),
    path: ticket.path,
    blockers:
      isClosed(ticket) || isArchived(ticket)
        ? []
        : openBlockers(ticket, board.tickets, []).map((blocker) => blockerInfo(blocker, board))
  }))

/** Liest das Board und gibt `answer` die Karten eines Bereichs, ohne `area` alle; zu einem unbekannten Bereich `notFound`. */
export function withCards(
  files: ProjectFiles,
  area: string | undefined,
  answer: (board: Board, cards: Card[]) => Answer | Misuse
): Answer | Misuse {
  const board = readBoard(files)
  const tickets = ticketsIn(board, area)
  return Array.isArray(tickets) ? answer(board, cardsOf(tickets, board)) : tickets
}

/** Ein Ticket nach seinem Pfad, etwa aus der Akte eines Pull Requests. Ohne `status` steht es nicht auf dem Board. */
export function ticketAt(
  board: Board,
  path: string
): { path: string; unreadable: boolean; title?: string; status?: string } {
  const ticket = board.tickets.find((one) => one.path === path)
  if (ticket) return { path, unreadable: false, title: ticket.title, status: ticket.status }
  // Ohne lesbare `workflow.json` ist offen, wo das Board liegt.
  const unreadable = board.problems.some(
    ({ file }) => file === REPO_CONFIG_PATH || file === path || path.startsWith(`${file}/`)
  )
  return { path, unreadable }
}

/** Der Status als Wort, wie er in der Datei steht. */
export const statusWord = (status: string): string => status || 'ohne Status'

/** Der Name einer Spalte. */
export const columnTitle = (board: Board, id: string | null): string =>
  id === null ? 'Archiv' : (board.config.columns.find((column) => column.id === id)?.title ?? id)

/** Die Blocker in einem Satzteil: `a/01 (claimed), b/02 (fehlt)`. */
export const blockerText = (blockers: readonly BlockerInfo[]): string =>
  blockers
    .map(({ id, missing, unreadable, status = '' }) => {
      const word = missing ? 'fehlt' : unreadable ? 'nicht lesbar' : statusWord(status)
      return `${id} (${word})`
    })
    .join(', ')

/** Eine Karte als Listenzeile; `details` stehen hinter dem Titel. */
export const cardLine = (card: Card, ...details: string[]): string =>
  `- ${[`${card.id} ${card.title}`, ...details, ...(card.blockers.length ? [`wartet auf ${blockerText(card.blockers)}`] : [])].join(' · ')}`
