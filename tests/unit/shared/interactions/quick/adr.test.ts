// Ticket 53: Kurztyp adr ohne Controller. Form und Fachregeln mit Pfad und Regel, die Antwort genau aus optionId,
// reason und revisit; ohne Alternative oder mit leerer Begründung gibt es keine Abgabe, und eine geänderte
// Reihenfolge der Optionen trägt weiter die gewählte ID. Modellstand und Dokument stehen im Rahmen, nie in der Antwort.
import adr from '@fixtures/agent-driven-interactions/quick/adr.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest, reviseInteraction } from '@src/shared/interactions/interaction'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import { adrContentOf } from '@src/shared/interactions/quick/adr'
import { composeNodesSchema } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf, quickSchemaProblem } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { selectable } from '@src/shared/interactions/frame-question'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = (request: unknown = adr.example) => openInteraction(iid('i7'), owner, ok(readCreateRequest(request)))
const answer = (payload: unknown, version = 1) => ({ eventId: 'e1', version, kind: 'answer', payload })
const send = (values: unknown, version = 1) =>
  ({ action: 'send', version, eventId: eid('klick-1'), selection: { values } }) as const

describe('adr: Form und Fachregeln', () => {
  it('führt adr im Verzeichnis und liest das Beispiel als Entscheidung auf Stufe quick mit dem Betreff als Titel', () => {
    expect(QUICK_TYPE_NAMES).toContain('adr')
    expect(readCreateRequest(adr.example)).toMatchObject({
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick',
      title: 'CSV-Import'
    })
    ok(readCreateRequest(adr.bound))
  })

  it.each(adr.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it.each([
    ['CLAUDE.md im Ordner adr', 'adr/CLAUDE.md'],
    ['Ordner .claude', '.claude/adr/0001-x.md'],
    ['außerhalb des Projekts', '../adr/0001-x.md']
  ])('weist ein gesperrtes Ziel ab: %s', (_name, path) => {
    const content = { ...adr.bound.content, document: { path } }
    expect(readCreateRequest({ requestKey: 'k1', content })).toMatchObject({
      reason: 'invalid_input',
      path: '/content/document/path'
    })
  })

  it('nimmt kein eigenes Nutzschema an: Die Antwort hat immer die Form des Typs', () => {
    const schema = { type: 'object', properties: {}, additionalProperties: true } as const
    expect(quickSchemaProblem(adr.example.content, schema)).toMatchObject({ path: '/schema' })
  })

  it('zeigt die Optionen mit Nachteil als Einzelwahl; Modellstand und Dokument stehen im Rahmen, nicht im Baum', () => {
    const frame = quickFrameOf(adr.bound.content)
    expect(v.safeParse(composeNodesSchema, frame?.compose).success).toBe(true)
    expect(frame?.compose).toEqual([
      {
        kind: 'single',
        id: 'optionId',
        label: 'optionId',
        options: adr.example.content.options.map(({ id, label, cost }) => ({ id, label, description: cost }))
      },
      { kind: 'text', id: 'reason', label: 'reason' },
      { kind: 'text', id: 'revisit', label: 'revisit', optional: true }
    ])
    expect(frame?.adr).toEqual({ model: adr.bound.content.model, document: adr.bound.content.document })
    expect(quickFrameOf(adr.example.content)?.adr).toEqual({})
    expect(adrContentOf(adr.bound.content)?.options[1]?.cost).toMatch(/Abhängigkeit/)
    expect(adrContentOf({ type: 'choice' })).toBeUndefined()
  })
})

describe('adr: Abgabe nur mit Alternative und Begründung', () => {
  it('liefert genau optionId, reason und revisit, die Begründung unverändert', () => {
    const sent = ok(quickSubmissionOf(open(), send(adr.answer)))
    expect(sent.submission['payload']).toEqual(adr.answer)
    expect(Object.keys(sent.submission['payload'] as object)).toEqual(['optionId', 'reason', 'revisit'])
  })

  it('schickt eine leere Wiedervorlage als leeren Text, auch wenn der Nutzer sie nie berührt hat', () => {
    const { revisit: _revisit, ...rest } = adr.answer
    expect(ok(quickSubmissionOf(open(), send(rest))).submission['payload']).toEqual({ ...rest, revisit: '' })
  })

  it.each([
    ['ohne Alternative', { reason: adr.answer.reason }],
    ['ohne Begründung', { optionId: 'lib' }],
    ['mit leerer Begründung', { optionId: 'lib', reason: '' }],
    ['mit Begründung nur aus Leerraum', { optionId: 'lib', reason: ' \n\t ' }]
  ])('sendet im Rahmen nichts %s', (_name, values) => {
    expect(quickSubmissionOf(open(), send(values))).toEqual({ reason: 'invalid_input', path: '/selection' })
  })

  it.each([
    ['ohne Alternative', { reason: 'x', revisit: '' }, '/payload/optionId', 'required'],
    ['fremde Alternative', { ...adr.answer, optionId: 'rewrite' }, '/payload/optionId', 'invalid_value'],
    ['leere Begründung', { ...adr.answer, reason: '' }, '/payload/reason', 'invalid_value'],
    ['Begründung nur aus Leerraum', { ...adr.answer, reason: ' \n ' }, '/payload/reason', 'invalid_value'],
    ['ohne Begründung', { optionId: 'lib', revisit: '' }, '/payload/reason', 'required'],
    ['Modell als fremdes Feld', { ...adr.answer, model: 'i1' }, '/payload/model', 'unknown_field']
  ])('weist eine Antwort des Hosts ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('lässt im Entwurf eine leere Begründung zu, sendet sie aber nicht', () => {
    expect(selectable(open(), { version: 1, leafId: 'reason', value: '' }, T0)).not.toHaveProperty('reason')
    expect(selectable(open(), { version: 1, leafId: 'optionId', value: 'rewrite' }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/value'
    })
  })

  it('trägt nach geänderter Reihenfolge der Optionen die gewählte ID, nicht die Stelle', () => {
    const reversed = { ...adr.example.content, options: [...adr.example.content.options].reverse() }
    const revised = ok(reviseInteraction(open(), { baseVersion: 1, content: reversed }, T0))
    expect(quickFrameOf(revised.content)?.compose?.[0]).toMatchObject({
      options: [{ id: 'lib' }, { id: 'parser' }]
    })
    const sent = ok(quickSubmissionOf(revised, send(adr.answer, 2)))
    expect(sent.submission['payload']).toMatchObject({ optionId: 'lib' })
    const submitted = ok(submitResponse(revised, answer(adr.answer, 2), T0))
    expect(submitted.event.payload).toMatchObject({ optionId: 'lib' })
  })
})
