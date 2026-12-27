// Ticket 53: Was der Rahmen an einer Architekturentscheidung ableitet. Die Vorschau nennt gewählte Variante, ihren
// Nachteil, Begründung, Wiedervorlage und den Modellstand, in beiden Sprachen; ohne Variante oder Begründung gibt es
// nichts zu senden. Die technischen Daten zeigen genau optionId, reason und revisit. Ein veralteter Modellstand
// (`conflict` an `/model`) hat sein eigenes Wort an der Übernahme.
import adr from '@fixtures/agent-driven-interactions/quick/adr.json'
import { describe, expect, it } from 'vitest'
import { adrPreviewOf, modelWord } from '@src/renderer/src/interactions/adr-view'
import { adoptionProblemOf, adoptionProblemWord } from '@src/renderer/src/interactions/adoption-view'
import { fieldLabelOf } from '@src/renderer/src/interactions/field-labels'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const itemOf = (content: Record<string, unknown> & { type: string }, values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(content)!
  return {
    interactionId: 'i53',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'adr',
    question: frame.question,
    compose: frame.compose!,
    ...(frame.adr && { adr: frame.adr }),
    ...(values && { values })
  }
}

describe('Architekturentscheidung im Rahmen', () => {
  it('nennt in der Vorschau Variante, Nachteil, Begründung, Wiedervorlage und Modellstand', () => {
    const item = itemOf(adr.bound.content, adr.answer)
    expect(previewOf(item, de)).toEqual({
      test: 'draft',
      text:
        'Bibliothek einsetzen · Nachteil: Mehr Formate. Zusätzliche Abhängigkeit und Lizenzprüfung. · ' +
        'Begründung: Mehr Formate wiegen die zusätzliche Abhängigkeit auf.\nLizenz ist MIT. · ' +
        'Wiedervorlage: Nach dem ersten Kundenimport · Modell Version 1 · Stand a1b2c3d'
    })
    expect(adrPreviewOf(item, en)).toContain('Drawback: Mehr Formate.')
    expect(adrPreviewOf(item, en)).toContain('Model version 1 · revision a1b2c3d')
    expect(adrPreviewOf(item, en)).toContain('Reason: ')
  })

  it('nennt eine offene Wiedervorlage und ein fehlendes Modell als Wort', () => {
    const item = itemOf(adr.example.content, { optionId: 'parser', reason: 'Schnell' })
    expect(adrPreviewOf(item, de)).toBe(
      'Bestehenden Parser erweitern · Nachteil: Schnell lieferbar. Sonderfälle bleiben bei uns. · ' +
        'Begründung: Schnell · Wiedervorlage: Offen · Ohne Modell'
    )
    expect(modelWord(item, en.adr)).toBe('No model')
  })

  it.each([
    ['ohne Variante', { reason: 'Weil' }],
    ['ohne Begründung', { optionId: 'lib' }],
    ['mit leerer Begründung', { optionId: 'lib', reason: ' ' }]
  ])('hat %s nichts zu senden', (_name, values) => {
    const item = itemOf(adr.bound.content, values)
    expect(adrPreviewOf(item, de)).toBeUndefined()
    expect(technicalOf(item)).toBeUndefined()
  })

  it('zeigt als technische Daten genau optionId, reason und revisit', () => {
    const technical = JSON.parse(technicalOf(itemOf(adr.bound.content, adr.answer))!)
    expect(technical).toEqual({ kind: 'answer', version: 1, payload: adr.answer })
  })
  it('zeigt eine unberührte Wiedervorlage in den technischen Daten als leeren Text, wie der Host sie bekommt', () => {
    const technical = JSON.parse(technicalOf(itemOf(adr.bound.content, { optionId: 'lib', reason: 'Weil' }))!)
    expect(technical.payload).toEqual({ optionId: 'lib', reason: 'Weil', revisit: '' })
  })

  it('beschriftet die Felder aus dem Katalog', () => {
    const item = itemOf(adr.bound.content)
    expect(
      item.compose!.map((leaf) => leaf.kind !== 'steps' && leaf.kind !== 'data' && fieldLabelOf(item, leaf, de))
    ).toEqual(['Entscheidung', 'Begründung', 'Wiedervorlage'])
  })

  it('hat für ein veraltetes Modell ein eigenes Wort, jeder andere Konflikt bleibt die geänderte Frage', () => {
    expect(adoptionProblemOf({ reason: 'conflict', path: '/model' })).toBe('model')
    expect(adoptionProblemOf({ reason: 'conflict', path: '/version' })).toBe('conflict')
    expect(adoptionProblemWord('model', de)).toBe('Modell geändert, Entscheidung erneut prüfen')
    expect(adoptionProblemWord('model', en)).toBe('Model changed, review the decision again')
  })
})
