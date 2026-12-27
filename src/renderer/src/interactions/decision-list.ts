/**
 * Die Liste der Seite „Entscheidungen“ als reine Regeln (agent-driven-interactions/07, bedienung.md): Abschnitte,
 * Suche und Filter, der Zähler des Knopfes über dem Raster, das Ziel des Kürzels „Nächste Entscheidung“ und ob eine
 * neu eintreffende Frage die Seite von selbst öffnen darf.
 *
 * Gezählt wird nur eine Entscheidung, die auf den Nutzer wartet: keine Information, kein Quiz, kein Bericht und
 * keine abgegebene Antwort; jede Frage einmal, auch wenn mehrere Ansichten sie zeigen.
 */
import type { SessionId } from '../../../shared/brands'
import { shownInFrame, type FrameItem } from '../../../shared/interactions/frame'
import { awaitsUser, byUrgency } from './frame-words'

/** Die Abschnitte der Liste in ihrer Folge: offen, Lernen und prüfen (Quiz, Bericht), Informationen, abgeschlossen. */
const SECTIONS = ['open', 'learn', 'info', 'done'] as const
type DecisionSection = (typeof SECTIONS)[number]

/** Status im Filter: alle oder ein Abschnitt außer den Informationen. */
export const STATUS_FILTERS = ['all', 'open', 'learn', 'done'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

/** Zeitraum der letzten Änderung: alle, die letzten 24 Stunden, die letzten 7 Tage. */
export const PERIOD_FILTERS = ['all', 'day', 'week'] as const
type PeriodFilter = (typeof PERIOD_FILTERS)[number]

export interface ListFilters {
  search: string
  status: StatusFilter
  period: PeriodFilter
  /** Nur Fragen dieser Session; fehlt: alle. */
  session?: SessionId
}

export const NO_FILTERS: ListFilters = { search: '', status: 'all', period: 'all' }

/** Was die Filter außer der Frage brauchen: die Uhr und der Name der Session einer Frage. */
interface FilterContext {
  now: number
  nameOf(item: FrameItem): string | undefined
  /** Die angehefteten Interaktionen (Ticket 23): Sie stehen oben, unabhängig von Status und Zeitraum. */
  pinned?: ReadonlySet<string>
}

const DAY_MS = 24 * 60 * 60_000
const PERIOD_MS: Record<Exclude<PeriodFilter, 'all'>, number> = { day: DAY_MS, week: 7 * DAY_MS }

/** Eine Entscheidung im engen Sinn: kein Quiz, kein Bericht. */
const isDecision = (item: FrameItem): boolean => item.purpose === undefined

/** Wartet die Frage als Entscheidung auf den Nutzer? Nur sie zählt und nur sie ist Ziel des Kürzels. */
const awaitsDecision = (item: FrameItem): boolean => isDecision(item) && awaitsUser(item)

/** Der Abschnitt einer Frage. Quiz und Bericht bleiben unter „Lernen und prüfen“, bis sie erledigt sind. */
export function sectionOf(item: FrameItem): DecisionSection {
  const live = item.state === 'published' || shownInFrame(item) || item.pendingDelivery !== undefined
  if (!isDecision(item) && live) return 'learn'
  // Auch eine Antwort oder Korrektur, deren Zustellung aussteht, bleibt unter „Offen“, bis der Agent sie bestätigt.
  if (shownInFrame(item) || item.pendingDelivery !== undefined) return 'open'
  return item.state === 'published' ? 'info' : 'done'
}

/** Die Zahl am Knopf über dem Raster: wartende Entscheidungen, jede Frage einmal. */
export const openDecisions = (items: readonly FrameItem[]): number =>
  new Set(items.filter(awaitsDecision).map((item) => item.interactionId)).size

function matchesSearch(item: FrameItem, search: string, name: string | undefined): boolean {
  const needle = search.trim().toLocaleLowerCase()
  if (!needle) return true
  return [item.title, item.question.text, name].some((text) => text?.toLocaleLowerCase().includes(needle))
}

function withinPeriod(item: FrameItem, period: PeriodFilter, now: number): boolean {
  if (period === 'all') return true
  return item.changedAt !== undefined && now - item.changedAt <= PERIOD_MS[period]
}

/** Passt die Frage zu Suche, Status, Zeitraum und Session? Ohne bekannte Zeit nur unter „Alle“. */
export function matchesFilters(item: FrameItem, filters: ListFilters, context: FilterContext): boolean {
  if (filters.session !== undefined && item.sessionId !== filters.session) return false
  if (filters.status !== 'all' && sectionOf(item) !== filters.status) return false
  if (!withinPeriod(item, filters.period, context.now)) return false
  return matchesSearch(item, filters.search, context.nameOf(item))
}

/** Sind Filter gesetzt? Dann bietet eine leere Liste das Zurücksetzen an. */
export const filtered = (filters: ListFilters): boolean =>
  filters.search.trim() !== '' || filters.status !== 'all' || filters.period !== 'all' || filters.session !== undefined

interface Section {
  /** Ein Abschnitt nach Status oder `pinned`, die angehefteten ganz oben (Ticket 23). */
  id: DecisionSection | 'pinned'
  items: FrameItem[]
}

/**
 * Passt eine angeheftete Frage? Status und Zeitraum zählen nicht (Q59: unabhängig vom Status erreichbar); Session
 * und Suche gelten wie für alle.
 */
const matchesPinned = (item: FrameItem, filters: ListFilters, context: FilterContext): boolean =>
  (filters.session === undefined || item.sessionId === filters.session) &&
  matchesSearch(item, filters.search, context.nameOf(item))

/**
 * Die Abschnitte mit ihren passenden Fragen, dringende zuerst; leere fallen weg. Angeheftete stehen nur oben im
 * Abschnitt `pinned` (Ticket 23).
 */
export function decisionSections(items: readonly FrameItem[], filters: ListFilters, context: FilterContext): Section[] {
  const isPinned = (item: FrameItem): boolean => context.pinned?.has(item.interactionId) === true
  const pinned = items.filter((item) => isPinned(item) && matchesPinned(item, filters, context)).sort(byUrgency)
  const shown = items.filter((item) => !isPinned(item) && matchesFilters(item, filters, context)).sort(byUrgency)
  const sections: Section[] = [
    { id: 'pinned', items: pinned },
    ...SECTIONS.map((id) => ({ id, items: shown.filter((item) => sectionOf(item) === id) }))
  ]
  return sections.filter(({ items: rows }) => rows.length > 0)
}

/** Die Sessions der Liste für den Filter, jede einmal, nach Namen. */
export function sessionChoices(
  items: readonly FrameItem[],
  nameOf: (item: FrameItem) => string | undefined
): { sessionId: SessionId; name: string }[] {
  const named = new Map<SessionId, string>()
  for (const item of items) if (!named.has(item.sessionId)) named.set(item.sessionId, nameOf(item) ?? item.sessionId)
  return [...named].map(([sessionId, name]) => ({ sessionId, name })).sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Die nächste wartende Entscheidung nach `currentId`, reihum in der Folge der Liste; ohne Auswahl die dringendste.
 * Quiz, Bericht und gesendete Antworten überspringt das Kürzel.
 */
export function nextPending(items: readonly FrameItem[], currentId: string | undefined): FrameItem | undefined {
  const waiting = [...items].sort(byUrgency).filter(awaitsDecision)
  const at = waiting.findIndex((item) => item.interactionId === currentId)
  return waiting[(at + 1) % Math.max(waiting.length, 1)]
}
