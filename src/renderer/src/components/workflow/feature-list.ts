/**
 * Was die Feature-Übersicht zeigt, ohne Oberfläche: welche Features sichtbar
 * sind und in welcher Folge, ihre Zähler und Balken, die Hinweise zum
 * Basisordner und wann Strg/Cmd+F in die Suche springt.
 */
import { byAttention } from '../../../../shared/workflow/backlog'
import { countTickets, matchesFeature, type AttentionCounts } from '../../../../shared/workflow/board'
import type { Feature, RootProblem, Ticket, WorkflowSnapshot } from '../../../../shared/workflow/model'

/** Eingestellte nur mit „Eingestellte zeigen“. */
export function visibleFeatures(features: readonly Feature[], showSunset: boolean): Feature[] {
  return features.filter((feature) => showSunset || !feature.sunset)
}

export function sunsetCount(features: readonly Feature[]): number {
  return features.filter(({ sunset }) => sunset).length
}

/** Die Treffer der Suche; wo eine Session dich braucht, oben, dann die mit laufender Session. */
export function shownFeatures(
  visible: readonly Feature[],
  query: string,
  attentionOf: (id: string) => AttentionCounts
): Feature[] {
  return byAttention(
    visible.filter((feature) => matchesFeature(feature, query)),
    attentionOf
  )
}

/**
 * Die Zähler eines Features. `done` und `stuck` sind die Anteile geschlossener
 * und blockierter Tickets an den nicht archivierten, für den Fortschrittsbalken.
 */
export type FeatureStats = ReturnType<typeof countTickets> & { total: number; done: number; stuck: number }

export const NO_STATS: FeatureStats = { open: 0, blocked: 0, closed: 0, archived: 0, total: 0, done: 0, stuck: 0 }

/** Zähler je sichtbarem Feature, einmal gerechnet. `all`: alle Tickets, für Blocker in anderen Features. */
export function featureStats(
  visible: readonly Feature[],
  ticketsOf: (id: string) => Ticket[],
  all: readonly Ticket[]
): Map<string, FeatureStats> {
  const stats = new Map<string, FeatureStats>()
  for (const feature of visible) {
    const own = ticketsOf(feature.id)
    const counts = countTickets(own, all)
    const active = counts.open + counts.closed
    stats.set(feature.id, {
      ...counts,
      total: own.length,
      done: active ? (counts.closed / active) * 100 : 0,
      stuck: active ? (counts.blocked / active) * 100 : 0
    })
  }
  return stats
}

/** Offene Tickets der sichtbaren Features, für die Kopfzeile. */
export function openTotal(stats: ReadonlyMap<string, FeatureStats>): number {
  return [...stats.values()].reduce((sum, one) => sum + one.open, 0)
}

/** So viele unlesbare Dateien nennt die Übersicht beim Namen; der Rest steht als Zahl da. */
const UNREADABLE_SHOWN = 3

/**
 * Hinweise zum Basisordner. Fehler stehen gerahmt in Rot; ein fehlender Ordner
 * ruhig, und ohne Features nur im leeren Zustand (`missingInEmpty`).
 */
export function rootNotices(
  snapshot: WorkflowSnapshot | undefined,
  featureCount: number
): {
  problem: RootProblem | undefined
  missingInEmpty: boolean
  unreadable: string[]
  unreadableMore: number
} {
  const problem = snapshot?.problem
  const unreadable = snapshot?.unreadable ?? []
  return {
    problem,
    missingInEmpty: problem === 'missing' && !featureCount,
    unreadable: unreadable.slice(0, UNREADABLE_SHOWN),
    unreadableMore: Math.max(0, unreadable.length - UNREADABLE_SHOWN)
  }
}

/**
 * Strg/Cmd+F (ohne Alt und Umschalt) springt in die Suche. Unter einem Overlay
 * kommt die Taste gar nicht an (`useWindowKey`). Hat schon jemand die Taste
 * behandelt (die Session-Suche der Seitenleiste, sessions/42), bleibt sie dort.
 */
export function isSearchKey(
  event: Pick<KeyboardEvent, 'key' | 'altKey' | 'shiftKey' | 'defaultPrevented'>,
  modifier: boolean
): boolean {
  return modifier && !event.altKey && !event.shiftKey && !event.defaultPrevented && event.key.toLowerCase() === 'f'
}
