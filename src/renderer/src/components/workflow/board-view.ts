/**
 * Regeln der Board-Ansicht ohne DOM und Store: welche Taste was auslöst, ob
 * an einem Ticket noch gearbeitet werden kann und was Karte und Zeile klein
 * dazu sagen. Die Komponenten des Boards lesen daraus.
 */
import { isArchived, isClosed } from '../../../../shared/workflow/board'
import type { Feature, Ticket, WorkflowColumn } from '../../../../shared/workflow/model'

/** Eine Spalte, wie das Board sie zeigt: mit ihren Karten; `archive` für die Spalte der Archivierten. */
export interface BoardColumn extends WorkflowColumn {
  archive: boolean
  cards: Ticket[]
}

/** Die Zähler „braucht dich“ und „läuft“ filtern die Karten, wie im Raster. */
export type Attention = 'needs-you' | 'running'

/** Was eine Taste im Board auslöst: in die Suche springen oder ein Ticket anlegen. */
type BoardShortcut = 'search' | 'new'

interface ShortcutTarget {
  closest(selectors: string): unknown
}

interface BoardKeyEvent {
  key: string
  defaultPrevented: boolean
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  isComposing: boolean
}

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

/*
 * Tasten im Board: N legt ein Ticket an, / springt in die Suche. Nicht in
 * Eingabefeldern und im Terminal, nicht unter einem Dialog, und nur, solange
 * das Board zu sehen ist.
 */
export function boardShortcut(event: BoardKeyEvent, context: BoardKeyContext): BoardShortcut | undefined {
  const shortcut = shortcutOf(event)
  if (!shortcut || !targetsBoard(context) || !context.inFront()) return undefined
  return shortcut === 'search' || context.canAdd ? shortcut : undefined
}

/** Eingestellt, geschlossen oder archiviert: nur noch Lesen, kein Ziehen und Verschieben. */
export function canWorkOn(ticket: Pick<Ticket, 'status'>, feature: Pick<Feature, 'sunset'> | undefined): boolean {
  return !feature?.sunset && !isClosed(ticket) && !isArchived(ticket)
}

/** Was Karte und Zeile klein dazu sagen: Kriterien, Dateireferenzen, Sessions. Nur Zahlen, das Wort steht im Tooltip. */
export interface Hint {
  key: string
  icon: 'check' | 'file' | 'history'
  text: string
  label: string
  done?: boolean
}

interface HintWords {
  hintCriteria: (checked: number, all: number) => string
  hintReferences: (count: number) => string
  hintSessions: (count: number) => string
}

export function hintsOf(ticket: Pick<Ticket, 'criteria' | 'references' | 'sessions'>, words: HintWords): Hint[] {
  const hints: Hint[] = []
  const all = ticket.criteria.length
  if (all) {
    const checked = ticket.criteria.filter((criterion) => criterion.checked).length
    hints.push({ key: 'criteria', icon: 'check', text: `${checked}/${all}`, label: words.hintCriteria(checked, all), done: checked === all })
  }
  if (ticket.references.length) {
    const count = ticket.references.length
    hints.push({ key: 'references', icon: 'file', text: `${count}`, label: words.hintReferences(count) })
  }
  if (ticket.sessions.length) {
    const count = ticket.sessions.length
    hints.push({ key: 'sessions', icon: 'history', text: `${count}`, label: words.hintSessions(count) })
  }
  return hints
}
