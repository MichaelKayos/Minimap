// Ticket 56: Ausfallstrategien lokal durchspielen. Der Agent nennt Dienst, Versuchsdauer und Erholung (synthetisch);
// der Nutzer wählt wiederholen, abbrechen oder lokale Kopie. Nur retry trägt retries und pauseMs, auch wenn der
// Entwurf nach einem Wechsel noch Werte dafür hat.
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { draftFits, leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { FAILURE_FIELDS, failurePayloadOf } from '@src/shared/interactions/quick/failure'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i56'), owner, ok(readCreateRequest(failure.example)))
const tree = () => quickFrameOf(failure.example.content)!.compose!
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const retry = { strategy: 'retry', retries: 2, pauseMs: 250 }
const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const

describe('failure: Form und Fachregeln', () => {
  it('liest das Beispiel als Kurztyp mit dem Dienst als Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking', title: 'Importdienst' })
  })

  it.each(failure.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it('hält die Grenzen aus quick.mjs: Versuch 1 bis 60000 ms, Erholung 0 bis 600000 ms', () => {
    const read = (attemptMs: number, recoveryMs: number) =>
      readCreateRequest({ requestKey: 'k1', content: { type: 'failure', service: 'S', attemptMs, recoveryMs } })
    for (const [attemptMs, recoveryMs] of [
      [1, 0],
      [60_000, 600_000]
    ] as const)
      expect(read(attemptMs, recoveryMs)).not.toHaveProperty('reason')
    expect(read(800, 600_001)).toMatchObject({ path: '/content/recoveryMs', rule: 'out_of_range' })
  })

  it('zeigt im Rahmen die Strategie ohne Vorauswahl, Wiederholungen und Pause als optionale Blätter', () => {
    expect(tree().map((node) => [node.id, node.kind, 'optional' in node && node.optional])).toEqual([
      [FAILURE_FIELDS.strategy, 'failure', false],
      [FAILURE_FIELDS.retries, 'slider', true],
      [FAILURE_FIELDS.pauseMs, 'slider', true]
    ])
    expect(failurePayloadOf(tree(), {})).toBeUndefined()
  })

  it('nimmt kein eigenes Nutzschema an und das Blatt nicht in einem freien Compose-Baum', () => {
    expect(quickTypeOf('failure')?.fitsSchema?.(failure.example.content, { type: 'object' })).toBe(false)
    const leaf = leafOf(tree(), FAILURE_FIELDS.strategy)
    const content = { type: 'compose', children: [leaf, { kind: 'slider', id: 's', label: 'S', min: 0, max: 5 }] }
    expect(readCreateRequest({ requestKey: 'k1', content })).toEqual({
      reason: 'invalid_input',
      path: '/content/children/0/kind',
      rule: 'allowed_value'
    })
  })
})

describe('failure: Strategie und Antwort', () => {
  it('gibt Vorschau und Host bei retry dieselbe Antwort mit retries und pauseMs', () => {
    expect(failurePayloadOf(tree(), retry)).toEqual(failure.answer)
    expect(blockPayloadOf('failure', tree(), retry)).toEqual(failure.answer)
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: retry } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: failure.answer })
  })

  it.each(['abort', 'cache'])(
    'entfernt bei %s retries und pauseMs aus der Antwort, auch aus einem alten Entwurf',
    (s) => {
      expect(failurePayloadOf(tree(), { ...retry, strategy: s })).toEqual({ strategy: s })
      expect(blockPayloadOf('failure', tree(), { ...retry, strategy: s })).toEqual({ strategy: s })
      const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: { ...retry, strategy: s } } }))
      expect(sent.submission).toMatchObject({ kind: 'answer', payload: { strategy: s } })
      expect(sent.submission['payload']).toEqual({ strategy: s })
    }
  )

  it('sperrt retry ohne Wiederholungen oder Pause; es gibt keine stille Vorgabe', () => {
    for (const values of [
      { strategy: 'retry' },
      { strategy: 'retry', retries: 2 },
      { strategy: 'retry', pauseMs: 250 }
    ])
      expect(quickSubmissionOf(open(), { ...shown, selection: { values } })).toEqual({
        reason: 'invalid_input',
        path: '/selection'
      })
  })

  it('prüft Strategie und Wartewerte schon im Entwurf', () => {
    const strategy = leafOf(tree(), FAILURE_FIELDS.strategy)!
    const pause = leafOf(tree(), FAILURE_FIELDS.pauseMs)!
    const retries = leafOf(tree(), FAILURE_FIELDS.retries)!
    expect(draftFits(strategy, 'restart')).toBe(false)
    expect(valueFits(strategy, 'cache')).toBe(true)
    expect([-10, 255, 10_010, 2.5].map((value) => draftFits(pause, value))).toEqual([false, false, false, false])
    expect([0, 250, 10_000].map((value) => draftFits(pause, value))).toEqual([true, true, true])
    expect([0, 1, 10, 11].map((value) => draftFits(retries, value))).toEqual([false, true, true, false])
  })

  it('liest eine gesendete Antwort als Werte je Blatt zurück', () => {
    expect(quickSentValuesOf(failure.example.content, failure.answer)).toEqual(retry)
    expect(quickSentValuesOf(failure.example.content, { strategy: 'cache' })).toEqual({ strategy: 'cache' })
  })
})

describe('failure: Prüfung im Host', () => {
  it('nimmt retry mit Werten sowie abort und cache ohne Werte an', () => {
    for (const payload of [failure.answer, { strategy: 'abort' }, { strategy: 'cache' }])
      expect(submitResponse(open(), answer(payload), T0)).toMatchObject({ event: { payload } })
  })

  it.each([
    ['fehlende Strategie', {}, '/payload/strategy', 'required'],
    ['fremde Strategie', { strategy: 'restart' }, '/payload/strategy', 'allowed_value'],
    ['retry ohne Pause', { strategy: 'retry', retries: 2 }, '/payload/pauseMs', 'required'],
    ['retry ohne Wiederholung', { strategy: 'retry', pauseMs: 250 }, '/payload/retries', 'required'],
    ['zu viele Wiederholungen', { ...retry, retries: 11 }, '/payload/retries', 'out_of_range'],
    ['negative Pause', { ...retry, pauseMs: -250 }, '/payload/pauseMs', 'out_of_range'],
    ['Pause außerhalb des Rasters', { ...retry, pauseMs: 255 }, '/payload/pauseMs', 'invalid_value'],
    ['abort mit Wiederholungen', { strategy: 'abort', retries: 2 }, '/payload/retries', 'unknown_field'],
    ['cache mit Pause', { strategy: 'cache', pauseMs: 250 }, '/payload/pauseMs', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})

describe('failure: get_docs', () => {
  it('liefert unter quick/failure Schema, Antwortvertrag und die Fehlerfälle, die der Server wirklich meldet', () => {
    const doc = readDoc('quick/failure')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/failure')
    expect(doc.value).toMatchObject({
      returns: '{strategy:"retry",retries,pauseMs} or {strategy:"abort"|"cache"}',
      schema: { required: ['type', 'service', 'attemptMs', 'recoveryMs'], additionalProperties: false }
    })
    const errors = doc.value['errors'] as { path: string; rule: string }[]
    const documented = errors.map((each) => `${each.path}:${each.rule}`)
    for (const row of failure.invalid.filter((each) => each.rule !== 'wrong_type' && each.rule !== 'required'))
      expect(documented).toContain(`${row.path}:${row.rule}`)
    for (const payload of [
      {},
      { strategy: 'restart' },
      { strategy: 'retry', retries: 2 },
      { ...retry, retries: 11 },
      { ...retry, pauseMs: 255 },
      { strategy: 'abort', retries: 2 }
    ]) {
      const got = submitResponse(open(), answer(payload), T0)
      if (!('rule' in got)) throw new Error('keine Ablehnung')
      expect(documented).toContain(`${got.path}:${got.rule}`)
    }
  })
})
