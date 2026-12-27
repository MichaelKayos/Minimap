// Ticket 44: Entscheidungsmatrix als Kurztyp matrix. Form und Fachregeln mit Pfad und Regel, die gewichtete Summe
// geteilt durch die Summe der Gewichte, stabile Rangfolge bei Gleichstand, die persönliche Wahl getrennt von der
// berechneten Rangfolge und die Antwort mit variantId und genau einem Gewicht je Kriterien-ID.
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { draftFits, leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { matrixRanking } from '@src/shared/interactions/quick/compose-matrix'
import { MATRIX_FIELDS, matrixPayloadOf } from '@src/shared/interactions/quick/matrix'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i44'), owner, ok(readCreateRequest(matrix.example)))
const tree = () => quickFrameOf(matrix.example.content)!.compose!
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const { variants } = matrix.example.content
const weightsOf = (weights: number[]) => weights.map(String)
const variant = (id: string, scores: number[]) => ({ id, label: id, scores })
/** Die Rangfolge zu gültigen Gewichten; ein Grund statt der Zeilen ist hier ein Testfehler. */
function ranking(weights: number[], rows: { id: string; label: string; scores: number[] }[] = variants) {
  const ranked = matrixRanking(rows, weights)
  if ('reason' in ranked) throw new Error(ranked.reason)
  return ranked
}

describe('matrix: Form und Fachregeln', () => {
  it('liest das Beispiel als Kurztyp ohne Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(matrix.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('erlaubt ein einzelnes Nullgewicht', () => {
    const content = structuredClone(matrix.example.content)
    content.criteria[0]!.weight = 0
    expect('content' in ok(readCreateRequest({ requestKey: 'k1', content }))).toBe(true)
  })

  it('nimmt Grenzen aus der Spezifikation: 50 Kriterien und Varianten, Beschriftungen bis 2000 Zeichen', () => {
    const ids = Array.from({ length: 50 }, (_, index) => `c${index}`)
    const content = {
      type: 'matrix',
      criteria: ids.map((id) => ({ id, label: 'x'.repeat(2_000), weight: 1 })),
      variants: ids.map((id) => ({ id, label: id, scores: ids.map(() => 3) }))
    }
    expect('content' in ok(readCreateRequest({ requestKey: 'k1', content }))).toBe(true)
    expect(quickFrameOf(content)?.compose).toHaveLength(2)
  })

  it('nimmt kein eigenes Nutzschema an: Die Antwort hat immer variantId und weights', () => {
    expect(quickTypeOf('matrix')?.fitsSchema?.(matrix.example.content, { type: 'object' })).toBe(false)
  })

  it('zeigt im Rahmen die Gewichte und die Wahl als zwei Blätter; ohne Wahl ist nichts gewählt', () => {
    expect(tree().map((leaf) => leaf.id)).toEqual([MATRIX_FIELDS.weights, MATRIX_FIELDS.variant])
    expect(leafOf(tree(), MATRIX_FIELDS.weights)).toMatchObject({ kind: 'weights', optional: true })
    expect(matrixPayloadOf(tree(), {})).toBeUndefined()
  })

  it('lehnt die Blätter der Matrix in einem freien Compose-Baum ab', () => {
    const leaf = tree()[0]
    const content = { type: 'compose', children: [leaf, { kind: 'slider', id: 's', label: 'S', min: 0, max: 5 }] }
    expect(readCreateRequest({ requestKey: 'k1', content })).toEqual({
      reason: 'invalid_input',
      path: '/content/children/0/kind',
      rule: 'allowed_value'
    })
  })
})

describe('matrix: berechnete Rangfolge', () => {
  it('teilt die gewichtete Summe durch die Summe der Gewichte: bei 2, 4, 3 ergibt der Pilot 35/9', () => {
    const ranked = ranking([2, 4, 3])
    expect(ranked.map((row) => row.id)).toEqual(['pilot', 'rewrite', 'patch'])
    expect(ranked[0]).toMatchObject({ id: 'pilot', score: 35 / 9, rank: 1 })
    expect(ranked.map((row) => row.score)).toEqual([35 / 9, 29 / 9, 24 / 9])
  })

  it('behält bei Gleichstand die Eingabereihenfolge, gleiche Werte teilen den Platz', () => {
    const ranked = ranking([1, 1], [variant('a', [1, 3]), variant('b', [3, 1]), variant('c', [4, 4])])
    expect(ranked.map((row) => [row.id, row.rank])).toEqual([
      ['c', 1],
      ['a', 2],
      ['b', 2]
    ])
  })

  it('rechnet mit einem einzelnen Nullgewicht', () => {
    expect(ranking([0, 0, 1]).map((row) => row.id)).toEqual(['rewrite', 'pilot', 'patch'])
  })

  it('scheitert bei allen Gewichten null, ungleichen Vektorlängen und Werten außerhalb 0–5', () => {
    expect(matrixRanking(variants, [0, 0, 0])).toEqual({ reason: 'positive_weight' })
    expect(matrixRanking(variants, [2, 4])).toEqual({ reason: 'one_score_per_criterion' })
    expect(matrixRanking([variant('a', [1]), variant('b', [1, 2])], [1])).toEqual({
      reason: 'one_score_per_criterion'
    })
    expect(matrixRanking(variants, [2, 4, 6])).toEqual({ reason: 'out_of_range' })
    expect(matrixRanking([variant('a', [7]), variant('b', [1])], [1])).toEqual({ reason: 'out_of_range' })
  })
})

describe('matrix: persönliche Wahl', () => {
  it('liefert variantId und genau ein Gewicht je Kriterien-ID, ohne geänderte Gewichte die des Agenten', () => {
    expect(matrixPayloadOf(tree(), { variantId: 'rewrite' })).toEqual(matrix.answer)
    expect(blockPayloadOf('matrix', tree(), { variantId: 'rewrite' })).toEqual(matrix.answer)
  })

  it('der Nutzer darf eine niedriger bewertete Alternative wählen', () => {
    expect(ranking([2, 4, 3]).at(-1)?.id).toBe('patch')
    expect(matrixPayloadOf(tree(), { variantId: 'patch' })).toMatchObject({ variantId: 'patch' })
  })

  it('eine Neusortierung durch andere Gewichte setzt und ändert keine Wahl', () => {
    const changed = { [MATRIX_FIELDS.weights]: weightsOf([5, 0, 0]) }
    expect(ranking([5, 0, 0])[0]?.id).toBe('patch')
    expect(matrixPayloadOf(tree(), changed)).toBeUndefined()
    expect(matrixPayloadOf(tree(), { ...changed, variantId: 'rewrite' })).toEqual({
      variantId: 'rewrite',
      weights: [
        { id: 'effort', weight: 5 },
        { id: 'safety', weight: 0 },
        { id: 'value', weight: 0 }
      ]
    })
  })

  it('nimmt alle Gewichte null als Entwurf an, sendet aber nicht', () => {
    const weights = leafOf(tree(), MATRIX_FIELDS.weights)!
    expect(draftFits(weights, weightsOf([0, 0, 0]))).toBe(true)
    expect(valueFits(weights, weightsOf([0, 0, 0]))).toBe(false)
    expect(matrixPayloadOf(tree(), { weights: weightsOf([0, 0, 0]), variantId: 'pilot' })).toBeUndefined()
  })

  it('nimmt als Entwurf keine ungleiche Länge, keinen Wert außerhalb 0–5 und keine unbekannte Variante an', () => {
    const weights = leafOf(tree(), MATRIX_FIELDS.weights)!
    const choice = leafOf(tree(), MATRIX_FIELDS.variant)!
    expect(draftFits(weights, weightsOf([2, 4]))).toBe(false)
    expect(draftFits(weights, weightsOf([2, 4, 6]))).toBe(false)
    expect(draftFits(weights, ['2', '4', 'x'])).toBe(false)
    expect(draftFits(choice, 'pilot')).toBe(true)
    expect(draftFits(choice, 'other')).toBe(false)
  })

  it('sendet über den Rückweg der Kurztypen ({ values }) und lehnt eine unvollständige Auswahl ab', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: { variantId: 'rewrite' } } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: matrix.answer })
    expect(quickSubmissionOf(open(), { ...shown, selection: { values: { weights: weightsOf([2, 4, 3]) } } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it('liest eine gesendete Antwort als Werte je Blatt zurück (Vorschau nach dem Senden)', () => {
    expect(quickSentValuesOf(matrix.example.content, matrix.answer)).toEqual({
      weights: ['2', '4', '3'],
      variantId: 'rewrite'
    })
    expect(quickSentValuesOf(matrix.example.content, { variantId: 'other', weights: [] })).toBeUndefined()
  })
})

describe('matrix: Prüfung im Host', () => {
  it('nimmt die Beispielantwort an, auch mit Gewichten in anderer Reihenfolge', () => {
    expect(submitResponse(open(), answer(matrix.answer), T0)).toMatchObject({ event: { payload: matrix.answer } })
    const reordered = { ...matrix.answer, weights: [...matrix.answer.weights].reverse() }
    expect(submitResponse(open(), answer(reordered), T0)).toMatchObject({ event: { payload: reordered } })
  })

  const weights = (...rows: [string, number][]) => rows.map(([id, weight]) => ({ id, weight }))
  const all = weights(['effort', 2], ['safety', 4], ['value', 3])

  it.each([
    ['unbekannte Variante', { variantId: 'other', weights: all }, '/payload/variantId', 'known_option'],
    ['ohne Variante', { weights: all }, '/payload/variantId', 'required'],
    ['fehlendes Gewicht', { variantId: 'pilot', weights: all.slice(0, 2) }, '/payload/weights', 'too_few'],
    [
      'doppeltes Gewicht',
      { variantId: 'pilot', weights: [...all, { id: 'value', weight: 1 }] },
      '/payload/weights/3/id',
      'unique_ids'
    ],
    [
      'unbekanntes Kriterium',
      { variantId: 'pilot', weights: [...all.slice(0, 2), { id: 'cost', weight: 1 }] },
      '/payload/weights/2/id',
      'known_option'
    ],
    [
      'Gewicht über 5',
      { variantId: 'pilot', weights: weights(['effort', 6], ['safety', 4], ['value', 3]) },
      '/payload/weights/0/weight',
      'out_of_range'
    ],
    [
      'alle Gewichte null',
      { variantId: 'pilot', weights: weights(['effort', 0], ['safety', 0], ['value', 0]) },
      '/payload/weights',
      'positive_weight'
    ],
    ['fremdes Feld', { ...matrix.answer, rank: 1 }, '/payload/rank', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})
