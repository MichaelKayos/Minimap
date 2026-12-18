/**
 * Die Suche der App (suche/02): Reiter, Präfixe, Quellen und ihre Gruppen, ohne
 * Oberfläche. Jede Kategorie ist eine Quelle hinter `SearchSource` (Q32); eine
 * neue ist eine Datei unter `sources/` und eine Zeile in `use-search-sources.ts`.
 * Ihr Platz unter „Alle“ und ihr Reiter stehen schon hier.
 */
import type { TextSearchFailure } from '../../../shared/text-search'
import type { TextPart } from './match'

/** Die Filter-Reiter im Fuß, in dieser Folge (Q12). */
export const SEARCH_TABS = ['all', 'sessions', 'actions', 'tickets', 'files', 'chats', 'text'] as const
export type SearchTab = (typeof SEARCH_TABS)[number]

/** Auf der Startseite gibt es nur Aktionen (Q26). */
export const START_TABS: readonly SearchTab[] = ['all', 'actions']

/** Die Gruppen unter „Alle“ in fester Folge (Q21); jede ist eine Quelle. */
const SOURCE_ORDER = ['sessions', 'tickets', 'files', 'actions', 'chats', 'worktrees', 'shells', 'folders'] as const
/** „Text“ steht nur in seinem Reiter, nicht unter „Alle“ (Q5). */
export type SourceId = (typeof SOURCE_ORDER)[number] | 'text' | 'chat-text'

/** Der Reiter jeder Quelle. Worktrees und Terminals erscheinen nur unter „Alle“ (Q12). */
const SOURCE_TAB: Readonly<Record<SourceId, SearchTab | undefined>> = {
  sessions: 'sessions',
  tickets: 'tickets',
  files: 'files',
  actions: 'actions',
  chats: 'chats',
  worktrees: undefined,
  shells: undefined,
  folders: undefined,
  text: 'text',
  // Nachrichten der Inbox-Chats (suche/08): eine zweite Quelle im Reiter „Text“.
  'chat-text': 'text'
}

/** Höchstens so viele Treffer je Gruppe unter „Alle“; die volle Liste im Reiter. */
export const GROUP_LIMIT = 5

/** Hier, oder daneben in einem neuen Feld (Mod+Enter, Q19). */
export type OpenMode = 'here' | 'beside'

/** Die Symbole der Treffer, Namen aus `AppIcon.vue`. */
export type SearchIcon =
  | 'plus'
  | 'terminalPlus'
  | 'terminal'
  | 'folder'
  | 'file'
  | 'settings'
  | 'save'
  | 'history'
  | 'panel'
  | 'cards'
  | 'board'
  | 'layers'
  | 'app'
  | 'arrow'
  | 'close'
  | 'play'
  | 'stop'
  | 'code'
  | 'branch'
  | 'chat'
  | 'ticket'
  | 'list'

/** Eine Zeile der Treffer: Daten, kein HTML (Q7). */
export interface SearchHit {
  /** Eindeutig in seiner Quelle; die Quelle findet damit, was sie öffnet. */
  id: string
  source: SourceId
  /** Der Titel, die Stellen zur Eingabe markiert. */
  parts: readonly TextPart[]
  /** Vor dem Titel die Nummer eines Tickets („#07“), markiert, wenn die Eingabe sie traf. */
  number?: TextPart | undefined
  icon: SearchIcon
  /**
   * Statt des Symbols: das einer Datei nach ihrem Namen (`FileGlyph.vue`) oder ein
   * Punkt im Ton eines Status (`dot`: die Klasse, etwa die einer Session).
   */
  glyph?: { file: string } | { dot: string } | undefined
  /** Ein Wort zum Stand, etwa „läuft“; `tone` ist die Klasse dafür. */
  status?: { word: string; tone: string } | undefined
  /** Rechts: Ordner, Feature, Ticket. */
  context?: string | undefined
  /** Rechts statt des Kontexts: das Kürzel einer Aktion, wie das Menü es schreibt. */
  keys?: string | undefined
  /** Lässt sich mit Mod+Enter daneben öffnen. */
  beside?: boolean | undefined
  /** Ausgeblendet (archiviert, geschlossen): hinten und zurückgenommen. */
  faded?: boolean | undefined
  /** Eine Fundstelle (Reiter „Text“, suche/06): die Zeile, ab 1; `parts` ist dann der Ausschnitt. */
  line?: number | undefined
  /** Im Reiter „Text“: die Datei, das Ticket oder der Chat, unter dem die Zeile steht. */
  group?: HitGroup | undefined
  /** Eine Fundstelle: wo sie steht; `open` liest sie hier, nicht aus der ID. */
  place?: HitPlace | undefined
  /** Unter „Alle“ die Zeile „Alle …“ am Ende einer gekürzten Gruppe: Sie wechselt in diesen Reiter. */
  more?: SearchTab | undefined
}

/** Wo eine Fundstelle steht (Reiter „Text“): in einer Datei an Zeile und Spalte, oder in einer Nachricht eines Chats. */
type HitPlace =
  | { kind: 'file'; path: string; line: number; column: number }
  | { kind: 'chat'; threadId: string; messageId?: string | undefined }

/** Der Kopf einer Gruppe im Reiter „Text“ (suche/06): je Datei, Ticket oder Chat einer. */
export interface HitGroup {
  /** Gleicher Schlüssel, gleiche Gruppe. */
  key: string
  parts: readonly TextPart[]
  icon: SearchIcon
  glyph?: { file: string } | undefined
  /** Rechts: Ordner oder Feature. */
  context?: string | undefined
}

/**
 * Was eine Quelle meldet, bevor sie fertig ist (Text, suche/06): die Treffer bis
 * jetzt, gestreamt; dass sie ausfiel (dann zeigt der Reiter einen Fehler); oder
 * dass es mehr Treffer gab, als sie liefert (dann „500+“).
 */
export interface SearchProgress {
  partial(hits: readonly SearchHit[]): void
  failed(reason: SearchFailure): void
  truncated?(): void
}

/** Warum eine Quelle ausfiel: die Gründe der Textsuche (`src/shared/text-search.ts`). */
export type SearchFailure = TextSearchFailure

/**
 * Eine Kategorie der Suche (Q32). `search` bekommt die Eingabe ohne Präfix und
 * liefert die Treffer, die besten zuerst; ohne Eingabe, was der Reiter leer zeigt.
 * Eine neue Eingabe bricht die vorige ab (`signal`). `open` tut, was ein Klick auf
 * das Element tut (Q19); die Suche ist dann schon zu.
 */
export interface SearchSource {
  id: SourceId
  search(
    query: string,
    signal: AbortSignal,
    progress?: SearchProgress
  ): readonly SearchHit[] | Promise<readonly SearchHit[]>
  open(hit: SearchHit, mode: OpenMode): void
}

/**
 * Die Gruppen mit Namen im Katalog (`search.groups`): Schnellaktionen, zuletzt
 * verwendet (in einem Reiter ohne Eingabe), zuletzt geöffnete Ordner (Startseite)
 * und je Quelle eine; die Quellen des Reiters „Text“ haben stattdessen Köpfe.
 */
type NamedGroupId = 'quick' | 'recent' | 'opened' | Exclude<SourceId, 'text' | 'chat-text'>

export type SearchGroup =
  | { id: NamedGroupId; hits: readonly SearchHit[]; head?: undefined }
  /** Eine Gruppe je Datei, Ticket oder Chat im Reiter „Text“ (suche/06): statt des Namens ihr Kopf. */
  | { id: `in-${number}`; hits: readonly SearchHit[]; head: HitGroup }

export function tabsFor(inEnvironment: boolean): readonly SearchTab[] {
  return inEnvironment ? SEARCH_TABS : START_TABS
}

/** Die Eingabe und der Reiter, der gilt: `>` heißt Aktionen, `#` Tickets (Q25), wo es den Reiter gibt. */
export function parseQuery(
  input: string,
  tab: SearchTab,
  tabs: readonly SearchTab[]
): { tab: SearchTab; query: string; prefix?: '>' | '#' } {
  const first = input.trimStart()[0]
  const prefix = first === '>' || first === '#' ? first : undefined
  const prefixed = prefix && (prefix === '>' ? 'actions' : 'tickets')
  if (prefix && prefixed && tabs.includes(prefixed)) {
    return { tab: prefixed, query: input.trimStart().slice(1).trim(), prefix }
  }
  return { tab, query: input.trim() }
}

/** Ein gewählter Reiter gilt: Das Präfix fällt aus der Eingabe. */
export function withTab(input: string, tab: SearchTab, tabs: readonly SearchTab[]): { input: string; tab: SearchTab } {
  return parseQuery(input, tab, tabs).prefix ? { input: input.trimStart().slice(1).trimStart(), tab } : { input, tab }
}

/** Der Reiter `step` weiter, rundum. */
export function cycleTab(tabs: readonly SearchTab[], current: SearchTab, step: number): SearchTab {
  const index = Math.max(0, tabs.indexOf(current))
  return tabs[(index + step + tabs.length) % tabs.length]!
}

/** Die Quellen, die der Reiter fragt: unter „Alle“ die der Gruppen, sonst die eine des Reiters. */
export function sourcesFor<S extends Pick<SearchSource, 'id'>>(tab: SearchTab, sources: readonly S[]): S[] {
  return sources.filter(({ id }) =>
    tab === 'all' ? (SOURCE_ORDER as readonly SourceId[]).includes(id) : SOURCE_TAB[id] === tab
  )
}

/** Die Tickets und Specs des Boards: Ihre Fundstellen stehen vorn (Klickdummy). */
const TICKETS = '.scratch/'

const inTickets = ({ place }: SearchHit): boolean => place?.kind === 'file' && place.path.startsWith(TICKETS)

/**
 * Der Reiter „Text“ in fester Folge wie im Klickdummy: zuerst Tickets und Specs
 * (`.scratch/`), dann die Chats (suche/08), dann die übrigen Dateien. So springt
 * die Liste nicht, während ripgrep streamt.
 */
function textOrder(results: ReadonlyMap<SourceId, readonly SearchHit[]>): SearchHit[] {
  const files = results.get('text') ?? []
  return [...files.filter(inTickets), ...(results.get('chat-text') ?? []), ...files.filter((hit) => !inTickets(hit))]
}

/** Die Zeile „Alle …“ unter einer gekürzten Gruppe; Enter wechselt in den Reiter (suche/02). */
const moreHit = (source: SourceId, tab: SearchTab): SearchHit => ({
  id: `more:${tab}`,
  source,
  parts: [],
  icon: 'arrow',
  more: tab
})

/** Die Gruppen zu den Treffern je Quelle: unter „Alle“ in fester Folge und gekürzt, sonst die des Reiters ganz. */
export function groupResults(tab: SearchTab, results: ReadonlyMap<SourceId, readonly SearchHit[]>): SearchGroup[] {
  if (tab === 'text') return headedGroups(textOrder(results))
  if (tab !== 'all') {
    return sourcesFor(
      tab,
      [...results.keys()].map((id) => ({ id }))
    ).flatMap(({ id }) => {
      const hits = results.get(id) ?? []
      return hits.length && id !== 'text' && id !== 'chat-text' ? [{ id, hits }] : []
    })
  }
  return SOURCE_ORDER.flatMap((id) => {
    const hits = results.get(id) ?? []
    if (!hits.length) return []
    const more = hits.length > GROUP_LIMIT ? SOURCE_TAB[id] : undefined
    const shown = hits.slice(0, GROUP_LIMIT)
    return [{ id, hits: more ? [...shown, moreHit(id, more)] : shown }]
  })
}

/** Reiter, die ohne Eingabe oben zeigen, was zuletzt verwendet wurde (Klickdummy). */
const RECENT_TABS: readonly SearchTab[] = ['sessions', 'tickets', 'files', 'chats']

/** Zeigt der Reiter ohne Eingabe „Zuletzt verwendet“? */
export const showsRecent = (tab: SearchTab): boolean => RECENT_TABS.includes(tab)

/**
 * Ohne Eingabe in einem Reiter mit „Zuletzt verwendet“ (Klickdummy): oben die
 * zuletzt verwendeten seiner Kategorie, darunter die übrigen; unter „Dateien“ nur
 * die zuletzt verwendeten.
 */
export function browseGroups(
  tab: SearchTab,
  recent: readonly SearchGroup[],
  results: ReadonlyMap<SourceId, readonly SearchHit[]>
): SearchGroup[] {
  const latest = recent.find(({ id }) => id === tab)?.hits ?? []
  const shown = new Set(latest.map(({ id }) => id))
  const rest =
    tab === 'files'
      ? []
      : groupResults(tab, results).flatMap((group) => {
          const hits = group.hits.filter(({ id }) => !shown.has(id))
          return hits.length ? [{ ...group, hits }] : []
        })
  return [...(latest.length ? [{ id: 'recent' as const, hits: latest }] : []), ...rest]
}

/**
 * Ohne Eingabe unter „Alle“ (Q4): oben die Schnellaktionen, darunter je Kategorie,
 * was zuletzt verwendet wurde (`recent`, suche/05).
 */
export function emptyGroups({
  quick,
  recent
}: {
  quick: readonly SearchHit[]
  recent: readonly SearchGroup[]
}): SearchGroup[] {
  return [{ id: 'quick' as const, hits: quick }, ...recent].filter(({ hits }) => hits.length)
}

/** Alle Treffer in der Folge der Gruppen: für die Pfeiltasten und `aria-activedescendant`. */
export function flatHits(groups: readonly SearchGroup[]): SearchHit[] {
  return groups.flatMap(({ hits }) => hits)
}

/** Im Reiter „Text“ (Q22): die Treffer je Datei, Ticket oder Chat, in der Folge ihres ersten Treffers. */
function headedGroups(hits: readonly SearchHit[]): SearchGroup[] {
  const groups = new Map<string, { head: HitGroup; hits: SearchHit[] }>()
  for (const hit of hits) {
    if (!hit.group) continue
    const group = groups.get(hit.group.key)
    if (group) group.hits.push(hit)
    else groups.set(hit.group.key, { head: hit.group, hits: [hit] })
  }
  return [...groups.values()].map(({ head, hits: inGroup }, index) => ({
    id: `in-${index}` as const,
    head,
    hits: inGroup
  }))
}
