// Ticket 56: Was der Rahmen an der Ausfallsimulation ableitet. Die Zeitachse als Datensatz der Datensicht aus 37 mit
// dem Ausgang jedes Versuchs als Wort, die Strategien ohne Empfehlung, und Vorschau, technische Daten und gesendete
// Antwort ohne retries und pauseMs, sobald die Strategie nicht retry ist.
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
import { describe, expect, it } from 'vitest'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import {
  failureTimelineFor,
  outcomeWord,
  strategyOptions,
  timelineDataset
} from '@src/renderer/src/interactions/failure-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const itemOf = (values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(failure.example.content)!
  return {
    interactionId: 'i56',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'failure',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
const nodes = itemOf().compose!
const retry = { strategy: 'retry', retries: 2, pauseMs: 250 }

describe('Ausfallsimulation im Rahmen', () => {
  it('zeigt die Zeitachse als Datensatz: Versuch drei startet nach 2100 ms und endet nach 2900 ms erfolgreich', () => {
    const timeline = failureTimelineFor(nodes, retry)!
    const dataset = timelineDataset(timeline.attempts, de.failure)
    expect(dataset.columns.map((column) => column.label)).toEqual(['Versuch', 'Start', 'Ende', 'Ausgang'])
    expect(dataset.rows).toEqual([
      { rowId: '1', cells: [1, 0, 800, 'Zeitüberschreitung'] },
      { rowId: '2', cells: [2, 1_050, 1_850, 'Zeitüberschreitung'] },
      { rowId: '3', cells: [3, 2_100, 2_900, 'Erfolgreich'] }
    ])
    expect(dataset.chart).toBeUndefined()
    expect(outcomeWord(timeline.outcome!, de.failure)).toBe('Erholt nach 2.900 ms')
    expect(outcomeWord(timeline.outcome!, en.failure)).toBe('Recovered after 2,900 ms')
  })

  it('zeigt keine Zeitachse, solange Strategie oder Wartewerte fehlen', () => {
    for (const values of [{}, { strategy: 'retry' }, { strategy: 'retry', retries: 2 }, { retries: 2, pauseMs: 250 }])
      expect(failureTimelineFor(nodes, values)).toBeUndefined()
  })

  it('nennt nach Abbruch und lokaler Kopie das Ende mit Zeitpunkt; die lokale Kopie als möglicherweise veraltet', () => {
    const abort = failureTimelineFor(nodes, { ...retry, strategy: 'abort' })!
    expect(abort.attempts).toHaveLength(1)
    expect(outcomeWord(abort.outcome!, de.failure)).toBe('Abbruch nach 800 ms')
    const cache = failureTimelineFor(nodes, { strategy: 'cache' })!
    expect(outcomeWord(cache.outcome!, de.failure)).toBe('Lokale Kopie nach 800 ms · möglicherweise veraltet')
  })

  it('bietet Wiederholen, Abbrechen und lokale Kopie an, ohne Empfehlung', () => {
    expect(strategyOptions(de.failure)).toEqual([
      { id: 'retry', label: 'Wiederholen' },
      { id: 'abort', label: 'Abbrechen' },
      { id: 'cache', label: 'Lokale Kopie' }
    ])
  })

  it('sendet retry erst mit beiden Wartewerten', () => {
    expect(hasDraft(itemOf())).toBe(false)
    expect(hasDraft(itemOf({ strategy: 'retry', retries: 2 }))).toBe(false)
    expect(previewOf(itemOf({ strategy: 'retry', retries: 2 }), de).text).toBe(
      'Bei Fehler: Wiederholen · Zusätzliche Versuche: 2 · Pause in ms: Nicht gesetzt'
    )
    expect(hasDraft(itemOf(retry))).toBe(true)
  })

  it.each(['abort', 'cache'])('lässt nach dem Wechsel auf %s retries und pauseMs aus Vorschau und Antwort', (s) => {
    const item = itemOf({ ...retry, strategy: s })
    expect(previewOf(item, de).text).toBe(`Bei Fehler: ${de.failure.strategies[s as 'abort']}`)
    expect(JSON.parse(technicalOf(item)!)).toEqual({ kind: 'answer', version: 1, payload: { strategy: s } })
  })

  it('zeigt die gesendete Antwort mit denselben Wörtern', () => {
    const values = quickSentValuesOf(failure.example.content, failure.answer)!
    const sent = { ...itemOf(), sent: { kind: 'answer', values, delivery: 'stored' } } satisfies FrameItem
    expect(previewOf({ ...sent, state: 'answered' }, de).text).toBe(
      'Bei Fehler: Wiederholen · Zusätzliche Versuche: 2 · Pause in ms: 250 · Gespeichert'
    )
    expect(JSON.parse(technicalOf(itemOf(retry))!)).toEqual({ kind: 'answer', version: 1, payload: failure.answer })
  })
})
