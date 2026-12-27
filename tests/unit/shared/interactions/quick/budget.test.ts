// Ticket 43: Tagesplanung als Kurztyp budget. Form und Fachregeln mit Pfad und Regel, die Antwort mit minutes und
// den geordneten taskIds, das Budget des Agenten getrennt vom geänderten Wert des Nutzers, Prüfung auch im Host.
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { budgetPayloadOf } from '@src/shared/interactions/quick/budget'
import { draftFits, leafOf } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i43'), owner, ok(readCreateRequest(budget.example)))
const tree = () => quickFrameOf(budget.example.content)!.compose!
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })

describe('budget: Form und Fachregeln', () => {
  it('liest das Beispiel als Kurztyp ohne Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(budget.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('nimmt kein eigenes Nutzschema an: Die Antwort hat immer minutes und taskIds', () => {
    expect(quickTypeOf('budget')?.fitsSchema?.(budget.example.content, { type: 'object' })).toBe(false)
  })

  it('zeigt im Rahmen Budget und Aufgaben als Baum mit den Feldern der Antwort als Blatt-IDs', () => {
    expect(tree().map((leaf) => leaf.id)).toEqual(['minutes', 'taskIds'])
    expect(leafOf(tree(), 'taskIds')).toMatchObject({ kind: 'plan', limit: { minutes: 90, leafId: 'minutes' } })
  })
})

describe('budget: Zeit verteilen', () => {
  it('mit 90 Minuten passen 20, 45 und 25 genau; die Antwort trägt minutes und nur die geordneten taskIds', () => {
    expect(budgetPayloadOf(tree(), { taskIds: ['fix', 'repro', 'test'] })).toEqual(budget.answer)
  })

  it('eine weitere Aufgabe mit 15 Minuten sperrt das Senden; bei 120 Minuten bleiben 15 übrig', () => {
    const all = ['repro', 'fix', 'test', 'docs']
    expect(budgetPayloadOf(tree(), { taskIds: all })).toBeUndefined()
    expect(blockPayloadOf('budget', tree(), { taskIds: all })).toBeUndefined()
    expect(budgetPayloadOf(tree(), { minutes: 120, taskIds: all })).toEqual({ minutes: 120, taskIds: all })
  })

  it('trennt ursprüngliches Budget und geänderten Wert: Der Inhalt behält 90, die Antwort trägt den Nutzerwert', () => {
    expect(budgetPayloadOf(tree(), { minutes: 60, taskIds: ['fix'] })).toEqual({ minutes: 60, taskIds: ['fix'] })
    expect(open().content).toMatchObject({ minutes: 90 })
  })

  it('nimmt als Entwurf auch eine leere oder volle Auswahl an, sendet sie aber nicht', () => {
    const plan = leafOf(tree(), 'taskIds')!
    expect(draftFits(plan, [])).toBe(true)
    expect(draftFits(plan, ['repro', 'fix', 'test', 'docs'])).toBe(true)
    expect(draftFits(plan, ['fix', 'fix'])).toBe(false)
    expect(draftFits(plan, ['other'])).toBe(false)
    expect(budgetPayloadOf(tree(), { taskIds: [] })).toBeUndefined()
  })

  it('sendet über den Rückweg der Kurztypen ({ values }) und lehnt leere oder zu volle Auswahl ab', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: { taskIds: ['fix'] } } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: { minutes: 90, taskIds: ['fix'] } })
    for (const taskIds of [[], ['repro', 'fix', 'test', 'docs']])
      expect(quickSubmissionOf(open(), { ...shown, selection: { values: { taskIds } } })).toEqual({
        reason: 'invalid_input',
        path: '/selection'
      })
  })
})

describe('budget: Prüfung im Host', () => {
  it('nimmt die Beispielantwort an', () => {
    expect(submitResponse(open(), answer(budget.answer), T0)).toMatchObject({ event: { payload: budget.answer } })
  })

  it.each([
    ['leere Auswahl', { minutes: 90, taskIds: [] }, '/payload/taskIds', 'invalid_value'],
    ['doppelte Aufgaben-ID', { minutes: 90, taskIds: ['fix', 'fix'] }, '/payload/taskIds', 'invalid_value'],
    ['unbekannte Aufgabe', { minutes: 90, taskIds: ['deploy'] }, '/payload/taskIds', 'invalid_value'],
    ['über dem Budget', { minutes: 90, taskIds: ['repro', 'fix', 'test', 'docs'] }, '/payload/taskIds', 'too_many'],
    ['ohne minutes', { taskIds: ['fix'] }, '/payload/minutes', 'required'],
    ['minutes über einen Tag', { minutes: 1441, taskIds: ['fix'] }, '/payload/minutes', 'invalid_value'],
    ['fremdes Feld', { ...budget.answer, start: true }, '/payload/start', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})
