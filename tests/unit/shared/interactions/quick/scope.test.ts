// Ticket 43: Auftragsrahmen als Kurztyp scope. include und acceptance nach dem Trimmen Pflicht, exclude darf leer
// sein und bleibt in der Antwort, die Antwort ist nur Text (keine Rechte), Prüfung auch im Host.
import scope from '@fixtures/agent-driven-interactions/quick/scope.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { draftFits, leafOf } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { scopePayloadOf } from '@src/shared/interactions/quick/scope'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i43'), owner, ok(readCreateRequest(scope.example)))
const tree = () => quickFrameOf(scope.example.content)!.compose!
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })

describe('scope: Form und Fachregeln', () => {
  it('liest das Beispiel als Kurztyp mit dem Gegenstand als Titel', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', title: 'CSV-Import' })
    expect(tree().map((leaf) => leaf.id)).toEqual(['include', 'exclude', 'acceptance'])
  })

  it.each(scope.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('nimmt kein eigenes Nutzschema an', () => {
    expect(quickTypeOf('scope')?.fitsSchema?.(scope.example.content, { type: 'object' })).toBe(false)
  })
})

describe('scope: Auftrag mit Grenzen', () => {
  it('verlangt include und acceptance nach dem Trimmen; exclude darf leer sein und bleibt in der Antwort', () => {
    expect(scopePayloadOf(tree(), { include: '  ', exclude: '', acceptance: 'Fertig' })).toBeUndefined()
    expect(scopePayloadOf(tree(), { include: 'Import', acceptance: ' \n' })).toBeUndefined()
    expect(scopePayloadOf(tree(), { include: ' Import ', acceptance: ' Drei Spalten ' })).toEqual({
      include: 'Import',
      exclude: '',
      acceptance: 'Drei Spalten'
    })
  })

  it('nimmt als Entwurf auch leeren Text an, aber nichts über der Höchstlänge', () => {
    const include = leafOf(tree(), 'include')!
    expect(draftFits(include, '')).toBe(true)
    expect(draftFits(include, 'x'.repeat(2_001))).toBe(false)
  })

  it('sendet nur Text: Die Antwort hat genau include, exclude und acceptance, keine Rechte oder Pfade', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: scope.answer } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: scope.answer })
    expect(Object.keys(sent.submission['payload'] as object)).toEqual(['include', 'exclude', 'acceptance'])
  })
})

describe('scope: Prüfung im Host', () => {
  it('nimmt die Beispielantwort an, auch ohne Grenzen', () => {
    expect(submitResponse(open(), answer(scope.answer), T0)).toMatchObject({ event: { payload: scope.answer } })
    const open2 = { include: 'Import', exclude: '', acceptance: 'Fertig' }
    expect(submitResponse(open(), answer(open2), T0)).toMatchObject({ event: { payload: open2 } })
  })

  it.each([
    ['include leer', { ...scope.answer, include: '   ' }, '/payload/include', 'invalid_value'],
    ['acceptance fehlt', { include: 'Import', exclude: '' }, '/payload/acceptance', 'required'],
    ['Rechte als Feld', { ...scope.answer, grants: ['write'] }, '/payload/grants', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})
