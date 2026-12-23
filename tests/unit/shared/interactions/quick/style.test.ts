// Ticket 47: Kurztyp style. Benannte Richtungen mit Eigenschaften aus geschlossenen Mengen (nie CSS), Antwort mit
// Richtung, Eigenschaften, Fixierungen, Bezug und optionalem Kommentar; der Entwurf steht als Ganzes in `values`.
import quick from '@fixtures/agent-driven-interactions/quick/style.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { frameItemOf } from '@src/shared/interactions/frame'
import { selectable } from '@src/shared/interactions/frame-question'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { QUICK_TYPE_NAMES, quickTypeOf } from '@src/shared/interactions/quick'
import { quickSchemaProblem } from '@src/shared/interactions/quick/read'
import { styleFrameSchema, stylePayloadOf, STYLE_COMMENT_MAX } from '@src/shared/interactions/quick/style'
import { quickFrameSubmission } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i47'), owner, ok(readCreateRequest(quick.example)))
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const frame = v.parse(styleFrameSchema, quick.example.content)

describe('Kurztyp style: Inhalt', () => {
  it('ergänzt den Titel aus dem Thema und führt style im Verzeichnis', () => {
    expect(QUICK_TYPE_NAMES).toContain('style')
    expect(readCreateRequest(quick.example)).toMatchObject({
      level: 'quick',
      purpose: 'decision',
      title: 'Wochenbericht des Pilotteams'
    })
  })

  it('kürzt ein langes Thema für den Titel', () => {
    const content = { ...quick.example.content, subject: 'x'.repeat(2_000) }
    expect(ok(readCreateRequest({ requestKey: 'k', content })).title).toHaveLength(200)
  })

  it.each(quick.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it('nimmt kein eigenes Nutzschema an', () => {
    expect(quickSchemaProblem(quick.example.content, { type: 'object' })).toMatchObject({ path: '/schema' })
  })

  it('zeigt im Baustein Thema und Richtungen, ohne Option und ohne Vorauswahl', () => {
    expect(quickTypeOf('style')?.frame?.(ok(readCreateRequest(quick.example)).content)).toEqual({
      question: { id: 'values', text: quick.example.content.subject, options: [] },
      style: frame
    })
  })
})

describe('Kurztyp style: Antwort', () => {
  it('nimmt Richtung, Eigenschaften, Fixierungen, Bezug und Kommentar an', () => {
    const submitted = ok(submitResponse(open(), answer(quick.answer), T0))
    expect(submitted.event).toMatchObject({ kind: 'answer', payload: quick.answer })
  })

  it.each([
    ['unbekannte Richtung', { directionId: 'other' }, '/payload/directionId', 'known_option'],
    ['unbenannte Farbwelt', { palette: 'red' }, '/payload/palette', 'allowed_value'],
    ['Fixierung doppelt', { locked: ['palette', 'palette'] }, '/payload/locked/1', 'unique_ids'],
    ['Fixierung ohne Eigenschaft', { locked: ['color'] }, '/payload/locked/0', 'allowed_value'],
    ['unbekannter Bezug', { target: 'footer' }, '/payload/target', 'allowed_value'],
    ['fremdes Feld', { css: 'body{}' }, '/payload/css', 'unknown_field'],
    ['zu langer Kommentar', { comment: 'x'.repeat(STYLE_COMMENT_MAX + 1) }, '/payload/comment', 'too_long']
  ])('weist eine Antwort ab: %s', (_name, change, path, rule) => {
    expect(submitResponse(open(), answer({ ...quick.answer, ...change }), T0)).toEqual({
      reason: 'invalid_input',
      path,
      rule
    })
  })

  it('lässt einen leeren Kommentar aus der Nutzlast weg', () => {
    expect(stylePayloadOf(frame, { ...quick.answer, comment: '  ' })).not.toHaveProperty('comment')
    expect(stylePayloadOf(frame, { ...quick.answer, directionId: 'other' })).toBeUndefined()
  })
})

describe('Kurztyp style: Entwurf im App-Rahmen', () => {
  it('setzt den Entwurf als Ganzes und nur mit passenden Werten', () => {
    const interaction = open()
    expect(selectable(interaction, { version: 1, values: quick.answer }, T0)).toMatchObject({ block: 'style' })
    expect(selectable(interaction, { version: 1, values: { ...quick.answer, palette: 'red' } }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/values'
    })
    expect(selectable(interaction, { version: 1, leafId: 'palette', value: 'ink' }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/leafId'
    })
    expect(selectable(interaction, { version: 1, optionId: 'studio' }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/optionId'
    })
  })

  it('sendet genau den gezeigten Entwurf und zeigt die gesendeten Werte', () => {
    const interaction = open()
    const draft = { version: 1, values: quick.answer }
    const send = { action: 'send', version: 1, eventId: eid('klick-1'), values: quick.answer } as const
    const raw = ok(quickFrameSubmission(interaction, send, draft))
    expect(raw.submission).toMatchObject({ kind: 'answer', payload: quick.answer })
    const changed = { ...send, values: { ...quick.answer, palette: 'mint' } }
    expect(quickFrameSubmission(interaction, changed, draft)).toEqual({ reason: 'conflict', path: '/values' })
    const answered = ok(submitResponse(interaction, raw.submission, T0)).interaction
    expect(frameItemOf(answered)).toMatchObject({ style: frame, sent: { kind: 'answer', values: quick.answer } })
  })
})
