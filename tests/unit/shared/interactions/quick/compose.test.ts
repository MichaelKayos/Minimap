// Ticket 11: Der Compose-Grundbaum mit Auswahl, Schritten, Ranking und Slider. Form und Fachregeln mit Pfad und
// Regel, die Antwort als Objekt je Blatt-ID, kein eigenes Nutzschema, keine Vorauswahl, derselbe Rückweg wie choice.
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { composePayloadOf, leavesOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i7'), owner, ok(readCreateRequest(compose.example)))
const children = () => quickFrameOf(compose.example.content)!.compose!
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })

describe('Compose: Form und Fachregeln', () => {
  it('liest das Beispiel als Stufe compose mit Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'compose', purpose: 'decision', mode: 'blocking', title: 'Release planen' })
    expect(leavesOf(children()).map((leaf) => leaf.id)).toEqual(['track', 'platforms', 'share', 'days'])
  })

  it.each(compose.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it.each(['__proto__', 'constructor', 'isPrototypeOf', 'toLocaleString'])('weist die geerbte Blatt-ID %s ab', (id) => {
    const content = { type: 'compose', children: [{ kind: 'slider', id, label: 'Anteil', min: 0, max: 10 }] }
    expect(readCreateRequest({ requestKey: 'k1', content })).toMatchObject({ reason: 'invalid_input' })
  })

  it('nimmt kein eigenes Nutzschema an: Die Antwort hat immer die Form des Baums', () => {
    expect(quickTypeOf('compose')?.fitsSchema?.(compose.example.content, { type: 'object' })).toBe(false)
  })
})

describe('Compose: Antwort je Blatt-ID', () => {
  it('nimmt eine vollständige Antwort an, ein optionales Blatt darf fehlen', () => {
    expect(submitResponse(open(), answer(compose.answer), T0)).toMatchObject({ event: { payload: compose.answer } })
  })

  it.each([
    ['fehlende Pflichtauswahl', { platforms: ['mac', 'win', 'linux'], share: 30 }, '/payload/track', 'required'],
    ['unbekanntes Blatt', { ...compose.answer, extra: 1 }, '/payload/extra', 'unknown_field'],
    [
      'Ranking ohne alle Einträge',
      { ...compose.answer, platforms: ['mac', 'win'] },
      '/payload/platforms',
      'invalid_value'
    ],
    ['Slider neben dem Raster', { ...compose.answer, share: 35 }, '/payload/share', 'invalid_value'],
    ['Slider über max', { ...compose.answer, share: 110 }, '/payload/share', 'invalid_value']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('macht aus dem Entwurf erst mit allen Pflichtblättern eine Nutzlast, in der Reihenfolge des Baums', () => {
    const { share, platforms } = compose.answer
    expect(composePayloadOf(children(), { share, platforms })).toBeUndefined()
    expect(Object.keys(composePayloadOf(children(), { share, platforms, track: 'beta' })!)).toEqual([
      'track',
      'platforms',
      'share'
    ])
    expect(composePayloadOf(children(), { ...compose.answer, gone: 'x' })).toBeUndefined()
  })

  it('prüft Werte je Blatt auf ganze Zahlen und volle Reihenfolgen', () => {
    const [track, platforms, share] = leavesOf(children())
    expect(valueFits(track!, 'stable')).toBe(true)
    expect(valueFits(track!, 'other')).toBe(false)
    expect(valueFits(platforms!, ['linux', 'mac', 'win'])).toBe(true)
    expect(valueFits(platforms!, ['linux', 'linux', 'win'])).toBe(false)
    expect(valueFits(share!, 40)).toBe(true)
    expect(valueFits(share!, 40.5)).toBe(false)
  })

  it('sendet über den Rückweg der Kurztypen ({ values }) und lehnt einen unvollständigen Entwurf ab', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: compose.answer } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: compose.answer })
    expect(quickSubmissionOf(open(), { ...shown, selection: { values: { share: 30 } } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })
})
