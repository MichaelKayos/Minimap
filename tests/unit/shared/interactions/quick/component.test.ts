// Ticket 60: Kurztyp component, eine gespeicherte Definition ohne Zusatzcode als Compose-Baum. Fixture
// `quick/component.json` (gespeicherter Inhalt mit Definition, Form des Aufrufs), Negativfälle wie in
// `component-check.mjs`: nur Felder der Definition, gültige Options-IDs, endliche Zahlen, `0` bleibt.
import fixture from '@fixtures/agent-driven-interactions/quick/component.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { numberOfText } from '@src/shared/interactions/quick/compose-number'
import { componentLeaves, componentType, componentValuesOf } from '@src/shared/interactions/quick/component'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { submitResponse } from '@src/shared/interactions/responses'
import { ok, opened, T0 } from '../interactions.testutil'

const content = v.parse(componentType.content, fixture.example.content)
const leaves = componentLeaves(content.definition)
const filled = { decision: 'hold', reason: 'Der Migrationstest fehlt.' }
const answered = (request: Record<string, unknown>, payload: unknown) =>
  submitResponse(opened(request), { eventId: 'e1', version: 1, kind: 'answer', payload }, T0)

describe('Kurztyp component: Darstellung', () => {
  it('legt aus dem gespeicherten Inhalt eine Entscheidung mit dem Gegenstand als Titel an', () => {
    const read = ok(readCreateRequest(fixture.example))
    expect(read).toMatchObject({ level: 'quick', purpose: 'decision', title: 'Pilotstart am Montag' })
  })

  it('rendert die fünf Feldarten als Blätter mit den Beschriftungen der Definition', () => {
    const frame = quickFrameOf(content)
    expect(frame?.question).toEqual({ id: 'values', text: 'Pilotstart am Montag', options: [] })
    expect(frame?.component).toEqual({ componentId: 'release.check', version: 1, title: 'Release-Check' })
    expect(frame?.compose?.map((leaf) => [leaf.kind, leaf.id, 'label' in leaf && leaf.label])).toEqual([
      ['choice', 'decision', 'Wie sollen wir fortfahren?'],
      ['text', 'reason', 'Wichtigster Grund'],
      ['text', 'todo', 'Nächste Schritte'],
      ['number', 'cost', 'Mehrkosten in Euro'],
      ['many', 'areas', 'Betroffene Bereiche']
    ])
    expect(frame?.compose?.[1]).toMatchObject({ singleLine: true })
    expect(frame?.compose?.[2]).not.toHaveProperty('singleLine')
    expect(frame?.compose?.[0]).not.toHaveProperty('optional')
    expect(frame?.compose?.[3]).toMatchObject({ optional: true })
  })

  it.each(fixture.invalid)('weist ab: $name', ({ content: sent, path, rule }) => {
    expect(readCreateRequest({ requestKey: 'k1', content: sent })).toMatchObject({
      reason: 'invalid_input',
      path,
      rule
    })
  })
})

describe('Kurztyp component: Antwort aus dem Entwurf', () => {
  it('überträgt nur Felder der Definition; ein fremder Wert im Entwurf bleibt liegen', () => {
    const values = componentValuesOf(leaves, { ...filled, part_secret: 'Nicht übermitteln', secret: 'x' })
    expect(values).toEqual(filled)
  })

  it('behält die Zahl 0, liest Komma und Punkt und lässt leere optionale Felder weg', () => {
    expect(componentValuesOf(leaves, { ...filled, cost: '0' })).toEqual({ ...filled, cost: 0 })
    expect(componentValuesOf(leaves, { ...filled, cost: '12,5' })).toMatchObject({ cost: 12.5 })
    expect(componentValuesOf(leaves, { ...filled, cost: '-1.5e2' })).toMatchObject({ cost: -150 })
    expect(componentValuesOf(leaves, { ...filled, cost: '', todo: '  ', areas: [] })).toEqual(filled)
    expect(componentValuesOf(leaves, { ...filled, todo: ' Prüfen ', areas: ['export'] })).toEqual({
      ...filled,
      todo: 'Prüfen',
      areas: ['export']
    })
  })

  it('sperrt das Senden bei fehlender Pflicht, unbekannter Option oder einem Text, der keine Zahl ist', () => {
    expect(componentValuesOf(leaves, { decision: 'hold' })).toBeUndefined()
    expect(componentValuesOf(leaves, { ...filled, reason: '   ' })).toBeUndefined()
    expect(componentValuesOf(leaves, { ...filled, decision: 'invalid' })).toBeUndefined()
    for (const cost of ['kein Wert', '0x10', '1e400', 'Infinity', 'NaN', '1 000'])
      expect(componentValuesOf(leaves, { ...filled, cost }), cost).toBeUndefined()
  })

  it('liest getippte Zahlen: leer ist leer, nie 0', () => {
    expect(numberOfText('')).toBe('empty')
    expect(numberOfText('  ')).toBe('empty')
    expect(numberOfText('0')).toBe(0)
    expect(numberOfText('-0,25')).toBe(-0.25)
    expect(numberOfText('.5')).toBe(0.5)
    expect(numberOfText('abc')).toBeUndefined()
  })

  it('legt Komponente und Version um die Werte; die gesendete Antwort steht als Entwurf mit Zahl als Text', () => {
    const payload = componentType.answer(content, { values: { ...filled, cost: '0' } })
    expect(payload).toEqual({ componentId: 'release.check', version: 1, values: { ...filled, cost: 0 } })
    expect(componentType.valuesOf?.(content, payload ?? {})).toEqual({ ...filled, cost: '0' })
    expect(componentType.answer(content, { values: { decision: 'hold' } })).toBeUndefined()
  })
})

describe('Kurztyp component: Antwortprüfung des Hosts', () => {
  const request = fixture.example
  const payload = (values: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    componentId: 'release.check',
    version: 1,
    values,
    ...extra
  })

  it('nimmt endliche Zahlen an, auch 0, und keine anderen', () => {
    expect(answered(request, payload({ ...filled, cost: 0 }))).toMatchObject({ event: { kind: 'answer' } })
    for (const cost of [Number.NaN, Number.POSITIVE_INFINITY, null, '3'])
      expect(answered(request, payload({ ...filled, cost })), String(cost)).toMatchObject({
        reason: 'invalid_input',
        path: '/payload/values/cost',
        rule: 'invalid_value'
      })
  })

  it('weist fremde Felder, Rechte und Entwürfe ab', () => {
    expect(answered(request, payload({ ...filled, grants: ['write'] }))).toMatchObject({
      path: '/payload/values/grants',
      rule: 'unknown_field'
    })
    expect(answered(request, payload(filled, { permissions: ['read'] }))).toMatchObject({
      path: '/payload/permissions',
      rule: 'unknown_field'
    })
    expect(answered(request, payload({ ...filled, areas: ['import', 'import'] }))).toMatchObject({
      path: '/payload/values/areas',
      rule: 'invalid_value'
    })
    expect(answered(request, { values: filled })).toMatchObject({ path: '/payload/componentId', rule: 'required' })
    expect(answered(request, payload(filled, { componentId: 'release.other' }))).toMatchObject({
      path: '/payload/componentId',
      rule: 'invalid_value'
    })
  })
})

describe('Kurztyp component: Auskunft', () => {
  // Wie `quick.mjs component`: Der Agent schickt ID, Version und Gegenstand; die Definition ergänzt der Host.
  it('get_docs zeigt die Form des Aufrufs ohne Definition', () => {
    const doc = readDoc('quick/component')
    const schema = 'value' in doc ? (doc.value['schema'] as { required: string[]; properties: object }) : undefined
    expect(schema?.required).toEqual(['type', 'componentId', 'version', 'inputs'])
    expect(Object.keys(schema?.properties ?? {})).toEqual(['type', 'componentId', 'version', 'inputs'])
  })
})
