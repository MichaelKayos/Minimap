/**
 * Was der App-Rahmen an der Ausfallsimulation ableitet (agent-driven-interactions/56): die Strategien als Optionen,
 * die gerechnete Zeitachse als Datensatz für die Datensicht aus 37 (je Versuch Start, Ende und Ausgang als Wort), das
 * Ende des Ablaufs als Satz und die Vorschau aus derselben Antwort, die der Host bekommt (`failurePayloadOf`).
 * Nichts hier wartet oder verbindet sich mit dem Dienst; die Zeiten sind gerechnet.
 */
import type { Dataset } from '../../../shared/datasets/dataset'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import { FAILURE_STRATEGIES, failureFits } from '../../../shared/interactions/quick/compose-failure'
import {
  leafOf,
  type ComposeLeaf,
  type ComposeNode,
  type ComposeValue
} from '../../../shared/interactions/quick/compose-tree'
import { FAILURE_FIELDS, failurePayloadOf } from '../../../shared/interactions/quick/failure'
import {
  failureTimelineOf,
  type FailureAttempt,
  type FailureOutcome
} from '../../../shared/interactions/quick/failure-timeline'
import type { QuickOption } from '../../../shared/interactions/quick/quick-type'

type FailureLeaf = ComposeLeaf & { kind: 'failure' }
type FailureWords = InteractionMessages['failure']

/** Ob die Frage eine Ausfallsimulation ist (eigene Vorschau). */
export const isFailureBlock = (item: FrameItem): boolean => item.block === 'failure'

/** Das Blatt mit Dienst, Versuchsdauer und Erholung; `undefined`, wenn der Baum keins trägt. */
export function failureLeafOf(nodes: readonly ComposeNode[]): FailureLeaf | undefined {
  const leaf = leafOf(nodes, FAILURE_FIELDS.strategy)
  return leaf?.kind === 'failure' ? leaf : undefined
}

/** Die Strategien als Optionen in fester Reihenfolge, ohne Empfehlung. */
export const strategyOptions = (words: FailureWords): QuickOption[] =>
  FAILURE_STRATEGIES.map((id) => ({ id, label: words.strategies[id] }))

/** Eine gewählte Strategie als Wort; ein fremder Wert bleibt leer. */
export const strategyWord = (value: ComposeValue | undefined, words: FailureWords): string =>
  failureFits(value) ? words.strategies[value] : ''

/** Die Zeitachse des Entwurfs: Versuche und Ende; `undefined`, solange Strategie oder Wartewerte fehlen. */
export function failureTimelineFor(
  nodes: readonly ComposeNode[],
  values: unknown
): { attempts: FailureAttempt[]; outcome?: FailureOutcome } | undefined {
  const leaf = failureLeafOf(nodes)
  const plan = failurePayloadOf(nodes, values)
  if (!leaf || !plan) return undefined
  const timeline = failureTimelineOf(leaf, plan)
  return 'reason' in timeline ? undefined : timeline
}

/** Die Versuche als Datensatz der Datensicht: Nummer, Start und Ende in ms und der Ausgang als Wort. */
export function timelineDataset(attempts: readonly FailureAttempt[], words: FailureWords): Dataset {
  return {
    title: words.timeline,
    columns: [
      { key: 'number', label: words.number, kind: 'number' },
      { key: 'start', label: words.start, kind: 'number', unit: 'ms' },
      { key: 'end', label: words.end, kind: 'number', unit: 'ms' },
      { key: 'status', label: words.status, kind: 'text' }
    ],
    rows: attempts.map((attempt) => ({
      rowId: String(attempt.number),
      cells: [attempt.number, attempt.startMs, attempt.endMs, attempt.ok ? words.ok : words.timeout]
    })),
    sources: []
  }
}

/** Das Ende des Ablaufs als Satz. */
export const outcomeWord = (outcome: FailureOutcome, words: FailureWords): string =>
  words.outcome[outcome.kind](words.ms(outcome.atMs))

/**
 * Die Vorschau der Ausfallsimulation: Strategie, bei retry Wiederholungen und Pause, aus derselben Rechnung wie die
 * Antwort; Werte einer anderen Strategie erscheinen nicht. Ohne Eingabe `undefined`.
 */
export function failurePreviewOf(
  item: FrameItem,
  words: InteractionMessages,
  values = item.values
): string | undefined {
  if (!values || Object.keys(values).length === 0) return undefined
  const own = words.failure
  const payload = failurePayloadOf(item.compose ?? [], values)
  const strategy = payload?.strategy ?? values[FAILURE_FIELDS.strategy]
  const parts = [words.field(own.strategy, strategyWord(strategy, own) || words.compose.unset)]
  if (strategy === 'retry') {
    const amount = (id: string) => {
      const value = values[id]
      return typeof value === 'number' ? String(value) : words.compose.unset
    }
    parts.push(words.field(own.retries, amount(FAILURE_FIELDS.retries)))
    parts.push(words.field(own.pause, amount(FAILURE_FIELDS.pauseMs)))
  }
  return words.listed(parts)
}
