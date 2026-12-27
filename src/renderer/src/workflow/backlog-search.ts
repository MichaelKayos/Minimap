/**
 * Die Suche im Feature Backlog, ohne Oberfläche (aus FeatureList.vue gezogen, infrastructure/27): die
 * Treffer, die Überschrift der Liste, die Beschriftung der Suche und welcher Treffer mit Enter
 * aufgeht.
 */
import type { Messages } from '../../../shared/i18n'
import { searchBacklog, searchEpic, type BacklogInput, type EpicCard } from '../../../shared/workflow/backlog'
import type { Feature } from '../../../shared/workflow/model'
import { ordered } from '../../../shared/workflow/priority'
import { shownFeatures } from './feature-list'

/** Was die Übersicht gerade zeigt und findet. */
interface BacklogResults {
  /** Das geöffnete Epic, sonst `undefined`. */
  openCard: EpicCard | undefined
  /** Es gibt Epics: Die Übersicht zeigt ihre Karten. */
  epicMode: boolean
  /** Der Suchbegriff ohne Leerzeichen am Rand, wie ihn „passt zu …“ nennt. */
  query: string
  searching: boolean
  /** Wie viele Features sichtbar sind. */
  visible: number
  /** Ohne Epics: die flache Liste, nach der Priorität (`looseFeatures`), beim Suchen nach Dringlichkeit. */
  plain: readonly Feature[]
  /** Mit Epics: passende Epic-Karten und Features. */
  found: { epics: readonly EpicCard[]; features: readonly Feature[] }
  /** Auf der Seite eines Epics: seine passenden Features. */
  inEpic: readonly Feature[]
}

/** Enter in der Suche öffnet den ersten Treffer: mit Epics zuerst ein Epic, sonst ein Feature. */
export function firstHit(results: BacklogResults): { kind: 'epic' | 'feature'; id: string } | undefined {
  const feature = (found: Feature | undefined) => (found ? { kind: 'feature' as const, id: found.id } : undefined)
  if (results.openCard) return feature(results.inEpic[0])
  if (!results.epicMode) return feature(results.plain[0])
  const [epic] = results.found.epics
  return epic ? { kind: 'epic', id: epic.id } : feature(results.found.features[0])
}

/** Über der Liste: beim Suchen die Treffer, sonst (nur für Screenreader) die Zahl der Features. */
function listHeading(results: BacklogResults, words: Messages['workflow']['features']): string {
  const { openCard, searching, found } = results
  if (openCard) return searching ? words.epics.shownInEpic(results.inEpic.length) : words.count(openCard.members.length)
  if (!searching) return words.count(results.visible)
  return results.epicMode
    ? words.epics.hits(found.epics.length, found.features.length)
    : words.shown(results.plain.length, results.visible)
}

/** Die Beschriftung der Suche: auf der Seite eines Epics nur seine Features, mit Epics beides. */
function searchLabel(
  results: Pick<BacklogResults, 'openCard' | 'epicMode'>,
  words: Messages['workflow']['features']['epics']
): string | undefined {
  if (results.openCard) return words.searchEpic
  return results.epicMode ? words.searchAll : undefined
}

/** Was die Suche liest: der Begriff, wie er im Feld steht, und der Stand der Übersicht. */
interface BacklogSearchState {
  query: string
  input: BacklogInput
  openCard: EpicCard | undefined
  epicMode: boolean
  /** Die sichtbaren Features (`visibleFeatures`). */
  visible: readonly Feature[]
  /** Die Priorität der Features ohne Epic (`looseFeatures` der Konfiguration, workflow-board/60). */
  looseOrder: readonly string[]
}

/**
 * Die Treffer der Suche mit Überschrift und Beschriftung: ohne Epics eine flache Liste (`plain`),
 * ohne Suchbegriff nach der Priorität, mit Suchbegriff wie bisher nach Dringlichkeit; mit Epics
 * Epic-Karten und Features (`found`), auf der Seite eines Epics nur seine Features (`inEpic`).
 */
export function backlogSearch(state: BacklogSearchState, words: Messages['workflow']['features']) {
  const query = state.query.trim()
  const results: BacklogResults = {
    openCard: state.openCard,
    epicMode: state.epicMode,
    query,
    searching: query !== '',
    visible: state.visible.length,
    plain: query
      ? shownFeatures(state.visible, state.query, state.input.attentionOf)
      : // Alle sichtbaren: Vor dem Lesen der Konfiguration stehen auch Features mit Epic hier.
        ordered(state.visible, state.looseOrder),
    found: searchBacklog(state.input, state.query),
    inEpic: state.openCard ? searchEpic(state.openCard, state.query) : []
  }
  return { ...results, heading: listHeading(results, words), label: searchLabel(results, words.epics) }
}
