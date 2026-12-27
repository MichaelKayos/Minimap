/**
 * Entscheidungen im Abgleich der Austauschfassung (M15, Ticket 68; D44): je Teil lokale Fassung, Dateifassung
 * oder Kombination, ohne Vorauswahl. Eine Wahl gilt nur für die Fassungen, die der Nutzer sah: Ändert eine
 * neue Vorschau lokale Fassung oder Datei, ist der Teil wieder offen; ein getippter Kombinationstext bleibt.
 * Reine Logik ohne Vue.
 */
import type { Messages } from '../../../shared/i18n/de'
import {
  needsDecision,
  openDecisions,
  type Direction,
  type ExchangeDecision
} from '../../../shared/work-contexts/exchange-compare'
import type { CompareRow, ImportOutcome, ImportPreview } from '../../../shared/work-contexts/exchange-import'

type Words = Messages['workContextExchange']['reconcile']
export type Choice = 'local' | 'file' | 'combined'

export interface DecisionState {
  /** Die Wahl je Teil mit dem Abdruck der Fassungen, für die sie galt. */
  choices: Record<string, { choice: Choice; seen: string }>
  /** Kombinationstexte; sie bleiben bei Abbruch und neuer Vorschau erhalten. */
  texts: Record<string, string>
}

export const emptyDecisions = (): DecisionState => ({ choices: {}, texts: {} })

const seenOf = (item: CompareRow) => JSON.stringify([item.local, item.file])

/** Die Wahl eines Teils, solange seine Fassungen dieselben sind; sonst keine. */
export function choiceOf(state: DecisionState, item: CompareRow): Choice | undefined {
  const found = state.choices[item.key]
  return found && found.seen === seenOf(item) ? found.choice : undefined
}

/** Der Vorschlag für eine Kombination: beide Fassungen, gleich gewichtet, ohne Wiederholung. */
function combinedText(item: CompareRow): string {
  const texts = [...new Set([item.local, item.file].filter((text): text is string => !!text))]
  return texts.join(item.part === 'title' ? ' ' : '\n\n')
}

/** Wählt für einen Teil; „Kombinieren“ legt den Text beim ersten Mal aus beiden Fassungen an. */
export function choose(state: DecisionState, item: CompareRow, choice: Choice): DecisionState {
  const texts =
    choice === 'combined' && state.texts[item.key] === undefined
      ? { ...state.texts, [item.key]: combinedText(item) }
      : state.texts
  return { choices: { ...state.choices, [item.key]: { choice, seen: seenOf(item) } }, texts }
}

/** Die Entscheidungen für die Bestätigung, nur für Teile, die eine brauchen, mit gültiger Wahl. */
export function decisionsFor(
  items: readonly CompareRow[],
  state: DecisionState,
  direction: Direction
): ExchangeDecision[] {
  const decisions: ExchangeDecision[] = []
  for (const item of items) {
    if (!needsDecision(item, direction)) continue
    const choice = choiceOf(state, item)
    if (choice === 'combined') decisions.push({ key: item.key, choice, text: state.texts[item.key] ?? '' })
    else if (choice) decisions.push({ key: item.key, choice })
  }
  return decisions
}

/** Wie viele Entscheidungen offen sind; eine leere Kombination zählt als offen. */
export const openCount = (items: readonly CompareRow[], state: DecisionState, direction: Direction): number =>
  openDecisions(items, decisionsFor(items, state, direction), direction)

/** Der Zustand der Import-Vorschau als Wort, mit Grund oder fehlender Basis. */
export function importStateText(preview: ImportPreview, words: Words): string {
  const parts = [words.states[preview.state]]
  if (preview.manual) parts.push(words.manual[preview.manual])
  else if (preview.state === 'changes' && preview.unknownBase) parts.push(words.unknownBase)
  return parts.join(' · ')
}

/** Der Ausgang eines bestätigten Imports als Satz aus dem Katalog. */
export function importOutcomeText(outcome: ImportOutcome, words: Words): string {
  return outcome.kind === 'imported'
    ? words.outcomes.imported(outcome.conflicts)
    : words.outcomes.stopped[outcome.cause]
}
