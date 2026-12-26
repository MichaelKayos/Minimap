/** Eine Rückfrage als ein Text und wieder in Teilen (remote-control/21). */
import { expect, it } from 'vitest'
import { questionCard, questionParts } from '@src/shared/sessions/native-question'

it('zerlegt für die Anzeige, was der Anbieter zusammensetzte, und nennt die Empfehlung', () => {
  const card = questionCard('Welches Format?\nFür den Export.', [
    { label: 'CSV (Empfohlen)', description: 'Öffnet jede Tabelle' },
    { label: 'JSON' }
  ])!
  expect(questionParts(card)).toEqual({
    question: 'Welches Format?\nFür den Export.',
    choices: [
      { value: 'CSV (Empfohlen)', label: 'CSV', detail: 'Öffnet jede Tabelle', recommended: true },
      { value: 'JSON', label: 'JSON', recommended: false }
    ]
  })
})

it('lässt bei Mehrfachauswahl jede Antwort im Text stehen', () => {
  const card = questionCard('Welche?', [{ label: 'Nord' }, { label: 'Süd', description: 'Zweiter' }], true)!
  expect(card).toEqual({ kind: 'question', subject: 'Welche?\nNord\nSüd — Zweiter' })
  expect(questionParts(card)).toEqual({ question: 'Welche?\nNord\nSüd — Zweiter', choices: [] })
})

it('nimmt keine doppelten Antworten an', () => {
  expect(questionCard('Welche?', [{ label: 'A' }, { label: 'A' }])).toBeUndefined()
})
