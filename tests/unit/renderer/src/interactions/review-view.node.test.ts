// Ticket 44: Was der Rahmen an Entscheidungsmatrix und Sammelreview ableitet. Die berechnete Rangfolge als Datensatz
// der Datensicht aus 37 (nur die Anzeige rundet auf zwei Stellen), die Wahl in der Reihenfolge des Agenten mit dem Platz
// als Wort, die Vorschau vor und nach dem Senden; im Sammelreview ändert die Anzeige-Reihenfolge keine Zuordnung.
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
import { describe, expect, it } from 'vitest'
import {
  batchCountsWord,
  batchRowsOf,
  batchProgressWord,
  rowsIn,
  type BatchLeaf
} from '@src/renderer/src/interactions/batch-view'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { reviewValueWord } from '@src/renderer/src/interactions/review-view'
import {
  choiceOptions,
  matrixDataset,
  matrixLeavesOf,
  scoreWord,
  weightRows,
  withWeight
} from '@src/renderer/src/interactions/matrix-view'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { withAction } from '@src/shared/interactions/quick/compose-batch'
import { leafOf, type ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const itemOf = (block: 'matrix' | 'batch', content: { type: string }, values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(content)!
  return {
    interactionId: 'i44',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block,
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
const weigh = (values?: ComposeValues) => itemOf('matrix', matrix.example.content, values)
const leaves = matrixLeavesOf(weigh().compose!)!
const review = (values?: ComposeValues) => itemOf('batch', batch.example.content, values)
const batchLeaf = leafOf(review().compose!, 'decisions') as BatchLeaf
const words = de.review.matrix

describe('Entscheidungsmatrix im Rahmen', () => {
  it('zeigt die Rangfolge als Datensatz: Pilot vorn mit 3,89; gerechnet wird ungerundet, gerundet nur die Anzeige', () => {
    const dataset = matrixDataset(leaves, undefined, words)
    expect(dataset.rows.map((row) => row.rowId)).toEqual(['pilot', 'rewrite', 'patch'])
    expect(dataset.rows[0]?.cells).toEqual(['Pilot mit Testgruppe', 3.89, 3, 5, 3])
    expect(dataset.columns.map((column) => column.label)).toEqual([
      'Alternative',
      'Ergebnis',
      'Wenig Aufwand',
      'Geringes Risiko',
      'Langfristiger Nutzen'
    ])
    expect(dataset.chart).toEqual({ label: 'variant', value: 'score' })
    expect(scoreWord(35 / 9, 'de')).toBe('3,89')
  })

  it('ordnet die Rangfolge mit geänderten Gewichten neu, die Wahl bleibt in der Reihenfolge des Agenten', () => {
    const changed = { weights: withWeight(leaves.weights, undefined, 'effort', 5)!.map(String) }
    expect(changed.weights).toEqual(['5', '4', '3'])
    const options = choiceOptions(leaves, changed, words, 'de')
    expect(options.map((option) => option.id)).toEqual(['patch', 'pilot', 'rewrite'])
    expect(options.map((option) => option.description)).toEqual([
      'Platz 2 von 3 · 3,25',
      'Platz 1 von 3 · 3,67',
      'Platz 3 von 3 · 2,67'
    ])
    expect(choiceOptions(leaves, undefined, words, 'de')[2]?.description).toBe('Platz 2 von 3 · 3,22')
  })

  it('ohne positives Gewicht: Varianten in Eingabereihenfolge ohne Ergebnis, ohne Diagramm und ohne Platz', () => {
    const zero = { weights: ['0', '0', '0'] }
    const dataset = matrixDataset(leaves, zero, words)
    expect(dataset.rows.map((row) => [row.rowId, row.cells[1]])).toEqual([
      ['patch', null],
      ['pilot', null],
      ['rewrite', null]
    ])
    expect(dataset.chart).toBeUndefined()
    expect(choiceOptions(leaves, zero, words, 'de').every((option) => option.description === undefined)).toBe(true)
  })

  it('zeigt jedes Gewicht neben dem des Agenten', () => {
    expect(weightRows(leaves.weights, { weights: ['2', '1', '3'] })[1]).toEqual({
      id: 'safety',
      label: 'Geringes Risiko',
      value: 1,
      original: 4
    })
    expect(withWeight(leaves.weights, undefined, 'other', 1)).toBeUndefined()
  })

  it('Senden erst mit Wahl; die Vorschau zeigt die Wahl, auch eine niedriger bewertete, und geänderte Gewichte', () => {
    expect(hasDraft(weigh({ weights: ['2', '4', '3'] }))).toBe(false)
    const chosen = weigh({ variantId: 'patch', weights: ['2', '1', '3'] })
    expect(hasDraft(chosen)).toBe(true)
    expect(previewOf(chosen, de)).toEqual({
      test: 'draft',
      text: 'Meine Wahl: Sofortkorrektur · Gewichte: Geringes Risiko: 1 statt 4'
    })
    expect(JSON.parse(technicalOf(chosen)!)).toMatchObject({ payload: { variantId: 'patch' } })
    expect(previewOf(weigh({ variantId: 'rewrite' }), de).text).toBe(
      'Meine Wahl: Parser ersetzen · Gewichte: Wie vorgeschlagen'
    )
  })

  it('zeigt die gesendete Antwort mit denselben Wörtern', () => {
    const sent = {
      ...weigh(),
      sent: { kind: 'answer', values: { weights: ['2', '4', '3'], variantId: 'rewrite' }, delivery: 'stored' }
    } satisfies FrameItem
    expect(previewOf({ ...sent, state: 'answered' }, de).text).toBe(
      'Meine Wahl: Parser ersetzen · Gewichte: Wie vorgeschlagen · Gespeichert'
    )
  })
})

describe('Sammelreview im Rahmen', () => {
  it('zeigt die Vorschläge wie vorgeschlagen oder offene zuerst, ohne die Zuordnung zu ändern', () => {
    const value = withAction(batchLeaf, undefined, 'empty', 'accept')!
    const given = batchRowsOf(batchLeaf, { decisions: value }, 'given')
    const openFirst = batchRowsOf(batchLeaf, { decisions: value }, 'open-first')
    expect(given.map((row) => row.id)).toEqual(['empty', 'dates', 'export'])
    expect(openFirst.map((row) => [row.id, row.action])).toEqual([
      ['dates', 'open'],
      ['export', 'open'],
      ['empty', 'accept']
    ])
    expect(batchProgressWord(batchLeaf, { decisions: value }, de)).toBe('1 von 3 eingeordnet')
  })

  it('hält die Reihenfolge beim Umschalten fest: eine weitere Entscheidung verschiebt keine Zeile', () => {
    const held = batchRowsOf(batchLeaf, { decisions: ['accept', 'open', 'open'] }, 'open-first').map((row) => row.id)
    const later = batchRowsOf(batchLeaf, { decisions: ['accept', 'reject', 'open'] }, 'given')
    expect(rowsIn(later, held).map((row) => [row.id, row.action])).toEqual([
      ['dates', 'reject'],
      ['export', 'open'],
      ['empty', 'accept']
    ])
    expect(rowsIn(later, undefined).map((row) => row.id)).toEqual(['empty', 'dates', 'export'])
  })

  it('Senden erst, wenn jeder Vorschlag eingeordnet ist; die Vorschau zählt die Entscheidungen', () => {
    expect(hasDraft(review({ decisions: ['accept', 'open', 'reject'] }))).toBe(false)
    expect(previewOf(review({ decisions: ['accept', 'open', 'reject'] }), de).text).toBe(
      'Übernehmen 1 · Verwerfen 1 · Offen 1'
    )
    const done = review({ decisions: ['accept', 'accept', 'defer'] })
    expect(hasDraft(done)).toBe(true)
    expect(JSON.parse(technicalOf(done)!).payload).toEqual({
      decisions: [
        { id: 'empty', action: 'accept' },
        { id: 'dates', action: 'accept' },
        { id: 'export', action: 'defer' }
      ]
    })
  })
})

describe('Ein Wert der Blätter aus Ticket 44 als Wort', () => {
  it('nennt Gewichte, die gewählte Variante und die gezählten Entscheidungen', () => {
    const { weights, matrix: grid } = leaves
    expect(reviewValueWord(weights, [], de)).toBe(words.agentWeights)
    expect(reviewValueWord(grid, 'pilot', de)).toBe('Pilot mit Testgruppe')
    expect(reviewValueWord(grid, 'fehlt', de)).toBe('')
    expect(reviewValueWord(batchLeaf, [], de)).toBe(batchCountsWord(batchLeaf, [], de))
  })
})
