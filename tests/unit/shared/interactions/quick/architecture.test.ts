// Ticket 50: Kurztyp architecture. Das C4-Modell aus 49 als Inhalt, informativ als Bericht ohne Antwort; die
// Fachregeln des Modells kommen als Korrekturregel des Kurzformats mit Pfad ab /content zurück.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import { describe, expect, it } from 'vitest'
import { C4_RULES } from '@src/shared/interactions/c4/model'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf, QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import { C4_INPUT_RULES } from '@src/shared/interactions/quick/architecture'
import { quickAnswerOf, quickFrameOf } from '@src/shared/interactions/quick/read'
import { INPUT_RULES } from '@src/shared/interactions/reasons'
import { applyChange, invalidCases } from '../c4/c4.testutil'
import { iid, ok, owner } from '../interactions.testutil'

const content = (): Record<string, unknown> => ({ type: 'architecture', ...structuredClone(c4.model) })
const request = (body = content()) => ({ requestKey: 'example-architecture-1', content: body })

describe('architecture: Form und Fachregeln', () => {
  it('liest das Beispiel als informativen Bericht mit dem Titel des Modells', () => {
    const opened = openInteraction(iid('i50'), owner, ok(readCreateRequest(request())))
    expect(opened).toMatchObject({
      level: 'quick',
      purpose: 'report',
      mode: 'informational',
      state: 'published',
      title: 'Native Antworten in Minimap'
    })
    expect(QUICK_TYPE_NAMES).toContain('architecture')
  })

  it('bildet jede Regel des C4-Modells auf eine Korrekturregel des Kurzformats ab', () => {
    for (const rule of C4_RULES) expect(INPUT_RULES).toContain(C4_INPUT_RULES[rule])
  })

  // Der Formfall „Titel fehlt“ kommt schon aus Valibot und hat seine eigene Regel.
  const ruleCases = invalidCases.filter((row) => row.rule !== 'form' && row.rule !== 'too_large')
  it.each(ruleCases.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const body = content()
    for (const change of row.change) applyChange(body, change)
    const refused = readCreateRequest(request(body))
    expect(refused).toEqual({
      reason: 'invalid_input',
      path: `/content${row.path}`,
      rule: C4_INPUT_RULES[row.rule as (typeof C4_RULES)[number]]
    })
  })

  it('weist ein fehlendes Modellfeld und ein fremdes Feld mit dem Pfad ab', () => {
    const body = content()
    delete body['views']
    expect(readCreateRequest(request(body))).toEqual({
      reason: 'invalid_input',
      path: '/content/views',
      rule: 'required'
    })
    expect(readCreateRequest(request({ ...content(), layout: 'grid' }))).toEqual({
      reason: 'invalid_input',
      path: '/content/layout',
      rule: 'unknown_field'
    })
  })
})

describe('architecture: Betrachten ist keine Antwort', () => {
  it('zeigt im Rahmen das Modell ohne Optionen', () => {
    const frame = quickFrameOf(content() as { type: string })
    expect(frame?.question).toEqual({ id: 'architecture', text: 'Native Antworten in Minimap', options: [] })
    expect(frame?.architecture?.views.map((view) => view.id)).toEqual([
      'context',
      'container',
      'component',
      'code',
      'landscape',
      'dynamic',
      'deployment'
    ])
  })

  it('macht aus keiner Auswahl eine Nutzlast und nimmt kein eigenes Nutzschema an', () => {
    const body = content() as { type: string }
    for (const selection of [undefined, {}, { viewId: 'container' }, { elementId: 'main' }])
      expect(quickAnswerOf(body, selection)).toBeUndefined()
    const type = quickTypeOf('architecture')
    expect(type?.fitsSchema?.(body as never, { type: 'object' })).toBe(false)
    expect(type?.checkAnswer(body as never, { viewId: 'context' }, '/payload')).toMatchObject({
      reason: 'invalid_input',
      path: '/payload'
    })
  })
})
