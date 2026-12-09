/**
 * Was das Board eines Features zeigt und entscheidet, ohne Oberfläche: welche
 * Tickets der Filter durchlässt, welche Spalten und Zeilen es gibt, die kleinen
 * Hinweise auf Karte und Zeile, wohin eine Karte darf (Ziehen, Alt+←/→, Liste)
 * und welche Taste im Board etwas tut. Store-Abfragen und Texte kommen als
 * Parameter herein; `WorkflowBoard.vue` und die Komponenten des Boards binden nur.
 */
import {
  columnOf,
  isArchived,
  isClosed,
  matchesQuery,
  type AttentionCounts,
  type MoveRefusal,
  type SessionPhase,
  type TicketSessionState
} from '../../../../shared/workflow/board'
import type { Messages } from '../../../../shared/i18n'
import type { Feature, Ticket, WorkflowColumn, WorkflowConfig } from '../../../../shared/workflow/model'
import { columnInfo, keyboardMove } from './BoardRules'

type WorkflowText = Messages['workflow']
type BoardText = WorkflowText['board']

/** Die Zähler „braucht dich“ und „läuft“ filtern die Karten, wie im Raster. */
export type Attention = 'needs-you' | 'running'

/**
 * Die Beschreibung als reiner Text für eine Zeile auf der Karte: ohne Zeichen für
 * Betonung, Code und Links, damit dort kein `**fett**` steht. Die Details stellen
 * sie als Markdown dar.
 */
export function plainDescription(text: string): string {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_]([^*_\s][^*_]*?)[*_](?![\w*])/g, '$1$2')
    .replace(/^\s*(?:[-*+]|\d+\.|#+|>)\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Eingestellt, geschlossen oder archiviert: nur noch Lesen, kein Ziehen und Verschieben. */
export function canWorkOn(ticket: Pick<Ticket, 'status'>, feature: Pick<Feature, 'sunset'> | undefined): boolean {
  return !feature?.sunset && !isClosed(ticket) && !isArchived(ticket)
}

export interface BoardFilter {
  query: string
  openOnly: boolean
  attention: Attention | undefined
  showArchived: boolean
}

/** Ob ein Filter Tickets ausblendet; dann bietet „Keine passen“ das Zurücksetzen an. */
export function filtersActive(filter: Pick<BoardFilter, 'query' | 'openOnly' | 'attention'>): boolean {
  return !!filter.query.trim() || filter.openOnly || !!filter.attention
}

/**
 * Die Tickets, die Suche, „Nur offene“ und der Zähler-Filter durchlassen.
 * Archivierte stehen nur mit „Archiv zeigen“ da (`shown`), zählen aber als Treffer.
 */
export function filterTickets(
  all: readonly Ticket[],
  filter: BoardFilter,
  sessionState: (ticket: Ticket) => TicketSessionState,
  typeName: (type: string) => string
): { matching: Ticket[]; shown: Ticket[] } {
  const matching = all.filter(
    (ticket) =>
      !(filter.openOnly && isClosed(ticket)) &&
      (!filter.attention || sessionState(ticket) === filter.attention) &&
      matchesQuery(ticket, filter.query, typeName(ticket.type))
  )
  return { matching, shown: matching.filter((ticket) => filter.showArchived || !isArchived(ticket)) }
}

/** Wie viele geschlossene „Nur offene“ gerade ausblendet, für den Zähler. */
export function closedHidden(all: readonly Ticket[], openOnly: boolean): number {
  return openOnly ? all.filter(isClosed).length : 0
}

/** Eine Spalte des Boards mit ihren Karten; `archive`: die angehängte Spalte der Archivierten. */
export interface BoardColumn extends WorkflowColumn {
  archive: boolean
  cards: Ticket[]
}

/** Die ID der Archiv-Spalte. Spalten der Einstellungen beginnen nie mit `_`: Hierher lässt sich nichts ziehen. */
export const ARCHIVE_COLUMN = '_archive'

/**
 * Die Spalten mit ihren Karten in der Folge der Einstellungen. „Nur offene“
 * blendet die geschlossene Spalte aus, solange darin nichts steht. Die
 * Archiv-Spalte gibt es nur mit „Archiv zeigen“ und mit Archivierten.
 */
export function boardColumns(
  config: WorkflowConfig,
  shown: readonly Ticket[],
  options: { openOnly: boolean; showArchived: boolean; archivedCount: number; archiveTitle: string },
  sortForColumn: (cards: Ticket[]) => Ticket[]
): BoardColumn[] {
  const active = shown.filter((ticket) => !isArchived(ticket))
  const columns = config.columns
    .map((column) => ({
      ...column,
      archive: false,
      cards: sortForColumn(active.filter((ticket) => columnOf(ticket, config) === column.id))
    }))
    .filter((column) => !(options.openOnly && column.id === config.mapping.resolved && !column.cards.length))
  if (!options.showArchived || !options.archivedCount) return columns
  const archive = { id: ARCHIVE_COLUMN, title: options.archiveTitle, color: 'slate' as const, archive: true }
  return [...columns, { ...archive, cards: shown.filter(isArchived) }]
}

/** Die Liste: dieselben Tickets in derselben Reihenfolge wie in den Spalten. */
export function listRows(columns: readonly BoardColumn[]): { ticket: Ticket; column: BoardColumn }[] {
  return columns.flatMap((column) => column.cards.map((ticket) => ({ ticket, column })))
}

/** Die Zähler „braucht dich“ und „läuft“; ohne Tickets nur, solange ihr Filter an ist. */
export function attentionItems(
  counts: AttentionCounts,
  active: Attention | undefined,
  text: WorkflowText['needsYou']
): { status: Attention; count: number; text: string }[] {
  const items = [
    { status: 'needs-you' as const, count: counts.needsYou, text: text.count(counts.needsYou) },
    { status: 'running' as const, count: counts.running, text: text.running(counts.running) }
  ]
  return items.filter(({ status, count }) => count > 0 || active === status)
}

/** Was Karte und Zeile klein dazu sagen: Kriterien, Dateireferenzen, Sessions. Nur Zahlen, das Wort steht im Tooltip. */
export interface Hint {
  key: 'criteria' | 'references' | 'sessions'
  icon: 'check' | 'file' | 'history'
  text: string
  label: string
  done?: boolean
}

type HintWords = Pick<BoardText, 'hintCriteria' | 'hintReferences' | 'hintSessions'>

export function hintsOf(ticket: Pick<Ticket, 'criteria' | 'references' | 'sessions'>, text: HintWords): Hint[] {
  const hints: Hint[] = []
  const all = ticket.criteria.length
  if (all) {
    const checked = ticket.criteria.filter((criterion) => criterion.checked).length
    hints.push({
      key: 'criteria',
      icon: 'check',
      text: `${checked}/${all}`,
      label: text.hintCriteria(checked, all),
      done: checked === all
    })
  }
  if (ticket.references.length) {
    const count = ticket.references.length
    hints.push({ key: 'references', icon: 'file', text: `${count}`, label: text.hintReferences(count) })
  }
  if (ticket.sessions.length) {
    const count = ticket.sessions.length
    hints.push({ key: 'sessions', icon: 'history', text: `${count}`, label: text.hintSessions(count) })
  }
  return hints
}

/** Der Typ steht nur, wenn er nicht der übliche ist: „Bau-Ticket“ auf jeder Karte sagt nichts. */
export function showKind(ticket: Ticket): boolean {
  return ticket.type !== 'task'
}

/**
 * Die Spalten zur Wahl für ein Ticket, in Liste und Details: die eigene und
 * jede, in die es darf.
 */
export function columnChoices(
  config: WorkflowConfig,
  current: string,
  refusalOf: (column: string) => MoveRefusal | undefined
): WorkflowColumn[] {
  return config.columns.filter(({ id }) => id === current || !refusalOf(id))
}

/** Was eine Spalte bedeutet, als Satz für den Spaltenkopf: Status, Auffang, was eine Session dort tut. */
export function columnInfoText(
  column: string,
  config: WorkflowConfig,
  text: BoardText,
  statusLabel: (status: string) => string,
  phaseAction: (phase: SessionPhase) => string
): string {
  const info = columnInfo(column, config)
  if (info.closed) return text.columnClosed
  const parts: string[] = []
  if (info.statuses.length)
    parts.push(text.columnStatuses(info.statuses.map((status) => `${statusLabel(status)} (${status})`).join(', ')))
  if (info.fallback) parts.push(text.columnFallback)
  if (info.phases.length) parts.push(text.columnSession(info.phases.map(phaseAction).join(', ')))
  if (info.target) parts.push(text.columnTarget)
  return parts.join(' ')
}

/**
 * Warum die gezogene Karte nicht in diese Spalte darf. In der eigenen Spalte
 * und ohne gezogene Karte gibt es keinen Grund; die Archiv-Spalte nimmt nie etwas.
 */
export function dragRefusal(
  dragged: Ticket | undefined,
  from: string | undefined,
  column: string,
  refusalOf: (ticket: Ticket, column: string) => MoveRefusal | undefined
): MoveRefusal | undefined {
  if (!dragged || column === from) return undefined
  if (column.startsWith('_')) return 'column'
  return refusalOf(dragged, column)
}

/** Ob die gezogene Karte hier abgelegt werden darf. */
export function canDrop(
  dragged: Ticket | undefined,
  from: string | undefined,
  refusal: MoveRefusal | undefined,
  column: string
): boolean {
  return !!dragged && column !== from && !refusal
}

/** Leere Spalte: beim Ziehen „Hier ablegen“, sonst der Hinweis aufs Ziehen, wo das geht. */
export function emptyColumnText(
  options: { droppable: boolean; archive: boolean; closed: boolean; sunset: boolean },
  text: BoardText
): string {
  if (options.droppable) return text.dropHere
  return options.archive || options.closed || options.sunset ? text.noCards : text.dropHint
}

/** Warum Alt+←/→ eine Karte nicht verschiebt, als Hinweis unter dem Kopf. */
export function moveRefusalText(refusal: MoveRefusal | 'edge' | 'sunset', id: string, text: WorkflowText): string {
  if (refusal === 'edge') return text.board.moveEdge(id)
  if (refusal === 'sunset') return text.board.moveRefused(id, text.startRefusal.sunset)
  if (refusal === 'triage')
    return text.board.moveRefused(id, `${text.moveRefusal.triage}. ${text.moveRefusalHint.triage}`)
  return text.board.moveRefused(id, text.moveRefusal[refusal])
}

type Keys = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>

/** Alt+→ ist `1`, Alt+← `-1`; jede andere Taste oder ein weiterer Modifikator verschiebt nichts. */
export function keyMoveDirection(event: Keys): -1 | 1 | undefined {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return undefined
  if (event.key === 'ArrowRight') return 1
  if (event.key === 'ArrowLeft') return -1
  return undefined
}

/**
 * Wohin Alt+←/→ die Karte schiebt, oder warum nicht: Eingestellte Features und
 * geschlossene oder archivierte Tickets bewegen sich nicht, sonst die nächste
 * erlaubte Spalte (`keyboardMove`).
 */
export function keyMovePlan(
  ticket: Ticket,
  config: WorkflowConfig,
  sunset: boolean,
  direction: -1 | 1,
  refusalOf: (column: string) => MoveRefusal | undefined
): { target: string } | { refusal: MoveRefusal | 'edge' | 'sunset' } {
  if (!canWorkOn(ticket, { sunset })) return { refusal: sunset ? 'sunset' : 'closed' }
  return keyboardMove(
    config.columns.map((column) => column.id),
    columnOf(ticket, config),
    direction,
    refusalOf
  )
}

/** Was eine Taste im Board auslöst: in die Suche springen oder ein Ticket anlegen. */
type BoardShortcut = 'search' | 'new'

interface ShortcutTarget {
  closest(selectors: string): unknown
}

type BoardKeyEvent = Pick<KeyboardEvent, 'key' | 'defaultPrevented' | 'ctrlKey' | 'metaKey' | 'altKey' | 'isComposing'>

interface BoardKeyContext {
  /** Das Element, auf dem die Taste ankam; fehlt es, gilt sie dem Fenster. */
  target: ShortcutTarget | undefined
  /** `document.body`: Taste ohne Fokus irgendwo. */
  body: unknown
  /** Liegt das Board vorn: zu sehen und unter keinem Dialog? Erst gefragt, wenn alles andere passt. */
  inFront: () => boolean
  /** Lässt das Board neue Tickets zu (Feature da, nicht eingestellt)? */
  canAdd: boolean
}

const FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

/** Die Taste selbst: N oder /, ohne Zusatztaste und nicht schon von jemand anderem behandelt. */
function shortcutOf(event: BoardKeyEvent): BoardShortcut | undefined {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return undefined
  if (event.key === '/') return 'search'
  return event.key === 'n' || event.key === 'N' ? 'new' : undefined
}

/** Nicht in Eingabefeldern, und nur im Board oder ohne Fokus irgendwo. */
function targetsBoard({ target, body }: BoardKeyContext): boolean {
  if (!target) return true
  if (target.closest(FIELDS)) return false
  return target === body || !!target.closest('.workflow')
}

/**
 * Tasten im Board: N legt ein Ticket an, / springt in die Suche. Nicht in
 * Eingabefeldern und im Terminal, nicht unter einem Dialog, und nur, solange
 * das Board zu sehen ist.
 */
export function boardShortcut(event: BoardKeyEvent, context: BoardKeyContext): BoardShortcut | undefined {
  const shortcut = shortcutOf(event)
  if (!shortcut || !targetsBoard(context) || !context.inFront()) return undefined
  return shortcut === 'search' || context.canAdd ? shortcut : undefined
}
