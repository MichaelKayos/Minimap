/**
 * Die eine Fassung einer Ansicht als Text (agenten-zugriff/05): das Zitat, das der Composer dem Auftrag
 * mitgibt, und später `text` von `view.show` (Ticket 08). Die Wörter kommen als Angabe, damit Oberfläche
 * und Hauptprozess dieselbe Funktion nehmen. Rein.
 */
import type { Messages } from '../i18n'
import { sessionStatuses } from '../session'
import { MAX_VIEW_TEXT, type SessionStatusWord, type ViewSubject } from './view'

type PageWords = Messages['sidebar']['pageContext']
/** Die Art der Seite für Chip und Schnellaktionen. */
type PageKind = keyof PageWords['pages']

export interface ViewWords {
  page: PageWords
  status: Pick<Messages['status'], 'session' | 'sessionCount'>
}

/** Die Art der Seite: einfache Seiten heißen „Seite“, nur „Workflows“ hat ein eigenes Wort. */
export function pageKindOf(subject: ViewSubject): PageKind {
  if (subject.kind !== 'page') return subject.kind
  return subject.page === 'workflows' ? 'workflows' : 'page'
}

type SubjectKind = ViewSubject['kind']
type SubjectOf<K extends SubjectKind> = ViewSubject & { kind: K }
/** Je Art der Seite eine Funktion, die nur Seiten dieser Art bekommt. */
type PerKind<R, W = ViewWords> = { readonly [K in SubjectKind]: (subject: SubjectOf<K>, words: W) => R }

/** Die Funktion für die Art dieser Seite; die Tabelle stellt sicher, dass sie zur Art passt. */
function forKind<R, W>(table: PerKind<R, W>, subject: ViewSubject): (subject: ViewSubject, words: W) => R {
  return table[subject.kind] as (subject: ViewSubject, words: W) => R
}

const titleOf = (subject: { title: string }): string | undefined => subject.title || undefined
const pathOf = (subject: { path?: string | null }): string | undefined => subject.path ?? undefined

/** Was die Seite zeigt, kurz: Datei, Session, Feature, Name der Seite. */
const SUBJECT_NAMES: PerKind<string | undefined, void> = {
  file: (subject) => subject.entry,
  diff: (subject) => subject.entry,
  session: titleOf,
  shell: titleOf,
  run: titleOf,
  board: (subject) => subject.feature || undefined,
  features: (subject) => subject.epic,
  review: pathOf,
  worktree: pathOf,
  page: (subject) => (subject.page === 'workflows' ? undefined : subject.page),
  grid: () => undefined
}

function subjectName(subject: ViewSubject): string | undefined {
  return forKind(SUBJECT_NAMES, subject)(subject, undefined)
}

/** Kurz für den Chip: Art der Seite und was sie zeigt. */
export function subjectLabel(subject: ViewSubject, words: PageWords): string {
  const page = words.pages[pageKindOf(subject)]
  const name = subjectName(subject)
  return name ? page + ' · ' + name : page
}

function statusWord(status: SessionStatusWord, words: ViewWords): string {
  return status === 'unknown' ? words.page.facts.unknownStatus : words.status.session[status]
}

function countsLine(counts: { [K in SessionStatusWord]?: number | undefined }, words: ViewWords): string | undefined {
  const parts: string[] = []
  for (const status of sessionStatuses) {
    const count = counts[status]
    if (count) parts.push(`${count} ${words.status.sessionCount[status](count)}`)
  }
  if (counts.unknown) parts.push(`${counts.unknown} ${words.page.facts.unknownStatus}`)
  return parts.length > 0 ? parts.join(' · ') : undefined
}

const none = (): string[] => []

/** Die Zeilen unter der Seite: Zeile und Auswahl, Status, Ticket und Filter, Zahl je Status. */
const SUBJECT_FACTS: PerKind<string[]> = {
  file: (subject, { page: { facts } }) => [
    ...(subject.line === undefined ? [] : [facts.line(subject.line)]),
    ...(subject.selection ? [facts.selection(subject.selection.from, subject.selection.to)] : [])
  ],
  diff: (subject, { page: { facts } }) => [facts.base[subject.base]],
  session: (subject, words) => [words.page.facts.status(statusWord(subject.status, words))],
  board: (subject, { page: { facts } }) => [
    ...(subject.ticket ? [facts.ticket(subject.ticket)] : []),
    ...(subject.filter ? [facts.filter(subject.filter)] : [])
  ],
  grid: (subject, words) => {
    const line = countsLine(subject.counts, words)
    return line ? [line] : []
  },
  shell: none,
  run: none,
  features: none,
  review: none,
  worktree: none,
  page: none
}

function subjectFacts(subject: ViewSubject, words: ViewWords): string[] {
  return forKind(SUBJECT_FACTS, subject)(subject, words)
}

/** Der Text der Ansicht: Kopf, Seite, ihre Zeilen, dann je weiteres Feld eine Zeile; höchstens 4096 Zeichen. */
export function viewText(subject: ViewSubject, panes: readonly ViewSubject[], words: ViewWords): string {
  const lines = [
    words.page.heading,
    subjectLabel(subject, words.page),
    ...subjectFacts(subject, words),
    ...panes.map((pane) => words.page.facts.beside(subjectLabel(pane, words.page)))
  ]
  return lines.join('\n').slice(0, MAX_VIEW_TEXT)
}
