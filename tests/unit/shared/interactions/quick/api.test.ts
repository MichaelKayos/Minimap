// Ticket 54: API-Verträge und Verbraucher vergleichen. Der Nutzer wählt bestehenden Vertrag, neue Version oder
// Vertagung; Vorschau und Antwort tragen dieselben changeIds, policy und note. Der Vertrag bleibt unverändert.
import api from '@fixtures/agent-driven-interactions/quick/api.json'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { API_FIELDS, apiPayloadOf } from '@src/shared/interactions/quick/api'
import { draftFits, leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i54'), owner, ok(readCreateRequest(api.example)))
const tree = () => quickFrameOf(api.example.content)!.compose!
const leaf = () => {
  const found = leafOf(tree(), API_FIELDS.policy)
  if (found?.kind !== 'api') throw new Error('kein Blatt api')
  return found
}
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const chosen = { [API_FIELDS.policy]: api.answer.policy, [API_FIELDS.note]: api.answer.note }
const change = (id: string) => ({ id, before: 'a · string', after: 'a · number', clients: [] })

describe('api: Form und Fachregeln', () => {
  it('liest das Beispiel als Kurztyp ohne Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(api.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('hält die Grenzen aus quick.mjs: 50 Änderungen, 50 Verbraucher je Änderung, Texte bis 2000 Zeichen', () => {
    const long = 'x'.repeat(2_000)
    const content = (count: number, clients: number, endpoint = long) => ({
      type: 'api',
      endpoint,
      changes: Array.from({ length: count }, (_, index) => ({
        id: `c${index}`,
        before: long,
        after: long,
        clients: Array.from({ length: clients }, () => long)
      }))
    })
    const read = (body: unknown) => readCreateRequest({ requestKey: 'k1', content: body })
    for (const fits of [content(50, 0), content(1, 50)]) {
      const created = ok(read(fits))
      expect(quickFrameOf(created.content)?.compose).toHaveLength(2)
    }
    expect(read(content(51, 0))).toMatchObject({ path: '/content/changes', rule: 'too_many' })
    expect(read(content(1, 51))).toMatchObject({ path: '/content/changes/0/clients', rule: 'too_many' })
    expect(read(content(1, 0, `${long}x`))).toMatchObject({ path: '/content/endpoint', rule: 'too_long' })
  })

  it('nimmt eine Änderung ohne bekannte Verbraucher an, ohne sie als verträglich zu kennzeichnen', () => {
    const warnings = leaf().changes.find((entry) => entry.id === 'warnings')
    expect(warnings).toEqual({ id: 'warnings', before: '–', after: 'warnings? · string[]', clients: [] })
    expect(Object.keys(warnings ?? {})).not.toContain('compatible')
  })

  it('zeigt entferntes Feld, geänderten Typ und neues optionales Feld als getrennte Änderungen', () => {
    expect(leaf().changes.map(({ id, before, after }) => [id, before, after])).toEqual([
      ['count', 'count · number', 'rowCount · number'],
      ['warnings', '–', 'warnings? · string[]'],
      ['status', 'status · string', 'status · number']
    ])
  })

  it('nimmt kein eigenes Nutzschema an und das Blatt nicht in einem freien Compose-Baum', () => {
    expect(quickTypeOf('api')?.fitsSchema?.(api.example.content, { type: 'object' })).toBe(false)
    const content = { type: 'compose', children: [leaf(), { kind: 'slider', id: 's', label: 'S', min: 0, max: 5 }] }
    expect(readCreateRequest({ requestKey: 'k1', content })).toEqual({
      reason: 'invalid_input',
      path: '/content/children/0/kind',
      rule: 'allowed_value'
    })
  })

  it('zeigt im Rahmen den Vergleich ohne Vorauswahl und einen optionalen Hinweis', () => {
    expect(tree().map((node) => node.id)).toEqual([API_FIELDS.policy, API_FIELDS.note])
    expect(apiPayloadOf(tree(), {})).toBeUndefined()
  })
})

describe('api: Migrationsweg und Antwort', () => {
  it.each(['preserve', 'version', 'defer'])('nimmt den Weg %s mit allen Änderungen an', (policy) => {
    expect(apiPayloadOf(tree(), { [API_FIELDS.policy]: policy })).toEqual({
      policy,
      changeIds: ['count', 'warnings', 'status'],
      note: ''
    })
  })

  it('gibt Vorschau und Host dieselbe Antwort mit changeIds, policy und note', () => {
    expect(apiPayloadOf(tree(), chosen)).toEqual(api.answer)
    expect(blockPayloadOf('api', tree(), chosen)).toEqual(api.answer)
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: chosen } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: api.answer })
  })

  it('sperrt den Versand ohne Weg und lehnt einen fremden Weg ab', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const missing = { [API_FIELDS.note]: 'nur ein Hinweis' }
    expect(apiPayloadOf(tree(), missing)).toBeUndefined()
    expect(quickSubmissionOf(open(), { ...shown, selection: { values: missing } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
    expect(draftFits(leaf(), 'deploy')).toBe(false)
    expect(valueFits(leaf(), 'version')).toBe(true)
  })

  it('liest eine gesendete Antwort als Werte je Blatt zurück', () => {
    expect(quickSentValuesOf(api.example.content, api.answer)).toEqual(chosen)
  })

  it('lässt den Vertrag unverändert: Inhalt und Baum bleiben nach der Antwort, wie der Agent sie schickte', () => {
    const interaction = open()
    const before = structuredClone(interaction.content)
    expect(submitResponse(interaction, answer(api.answer), T0)).toMatchObject({ event: { payload: api.answer } })
    expect(interaction.content).toEqual(before)
    expect(interaction.content).toEqual(api.example.content)
  })

  it('weist doppelte Änderungs-IDs auch in einem großen Inhalt ab', () => {
    const changes = [change('a'), change('b'), change('c'), change('b')]
    const refused = readCreateRequest({ requestKey: 'k1', content: { type: 'api', endpoint: 'GET /x', changes } })
    expect(refused).toEqual({ reason: 'invalid_input', path: '/content/changes/3/id', rule: 'unique_ids' })
  })
})

describe('api: Prüfung im Host', () => {
  it('nimmt die Beispielantwort an, auch mit anderer Reihenfolge der Änderungen und leerem Hinweis', () => {
    expect(submitResponse(open(), answer(api.answer), T0)).toMatchObject({ event: { payload: api.answer } })
    const reordered = { ...api.answer, changeIds: [...api.answer.changeIds].reverse(), note: '' }
    expect(submitResponse(open(), answer(reordered), T0)).toMatchObject({ event: { payload: reordered } })
  })

  const [first, second, third] = api.answer.changeIds
  it.each([
    ['fehlende Auswahl', { changeIds: api.answer.changeIds, note: '' }, '/payload/policy', 'required'],
    ['fremder Weg', { ...api.answer, policy: 'deploy' }, '/payload/policy', 'allowed_value'],
    ['fehlende Änderung', { ...api.answer, changeIds: [first, second] }, '/payload/changeIds', 'too_few'],
    [
      'doppelte Änderung',
      { ...api.answer, changeIds: [first, second, third, first] },
      '/payload/changeIds/3',
      'unique_ids'
    ],
    [
      'unbekannte Änderung',
      { ...api.answer, changeIds: [first, second, 'other'] },
      '/payload/changeIds/2',
      'known_option'
    ],
    ['ohne Hinweis', { policy: 'defer', changeIds: api.answer.changeIds }, '/payload/note', 'required'],
    ['fremdes Feld', { ...api.answer, deploy: true }, '/payload/deploy', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})

describe('api: get_docs', () => {
  it('liefert unter quick/api Schema, Antwortvertrag und die Fehlerfälle, die der Server wirklich meldet', () => {
    const doc = readDoc('quick/api')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/api')
    expect(doc.value).toMatchObject({
      returns: '{policy:"preserve"|"version"|"defer",changeIds:[all change ids],note}',
      schema: { type: 'object', required: ['type', 'endpoint', 'changes'] }
    })
    const errors = doc.value['errors'] as { path: string; rule: string }[]
    const documented = errors.map((each) => `${each.path}:${each.rule}`)
    for (const name of ['doppelte ID', 'keine Änderung', 'Endpunkt ohne Text']) {
      const row = api.invalid.find((each) => each.name === name)!
      expect(documented).toContain(`${row.path.replace(/\/\d+\//g, '/<i>/')}:${row.rule}`)
    }
    const [first, second] = api.answer.changeIds
    const refused = (payload: unknown) => submitResponse(open(), answer(payload), T0)
    for (const [payload, path] of [
      [{ changeIds: api.answer.changeIds, note: '' }, '/payload/policy'],
      [{ ...api.answer, changeIds: [first, second] }, '/payload/changeIds'],
      [{ ...api.answer, changeIds: [first, second, 'x'] }, '/payload/changeIds/<i>']
    ] as const) {
      const got = refused(payload)
      if (!('rule' in got)) throw new Error('keine Ablehnung')
      expect(errors).toContainEqual(expect.objectContaining({ path, rule: got.rule }))
    }
  })
})
