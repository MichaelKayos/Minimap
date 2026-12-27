// Ticket 57: Rechtevorschläge pro Rolle. Der Agent nennt Rollen und Ressourcen; der Nutzer schlägt je Zelle eine Stufe
// vor (Vorgabe kein Zugriff) und begründet jeden Zugriff. Die Antwort ist nur der Vorschlag {grants, reason}: Minimap
// vergibt keine Rechte und ändert keine Konfiguration.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { QUICK_ERRORS } from '@src/shared/interactions/docs/errors'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { ACCESS_FIELDS, accessPayloadOf, reasonNeeded } from '@src/shared/interactions/quick/access'
import {
  ACCESS_DEFAULT,
  accessLevelAt,
  accessLevelsOf,
  withAccess
} from '@src/shared/interactions/quick/compose-access'
import { draftFits, leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i57'), owner, ok(readCreateRequest(access.example)))
const tree = () => quickFrameOf(access.example.content)!.compose!
const leaf = () => {
  const found = leafOf(tree(), ACCESS_FIELDS.grants)
  if (found?.kind !== 'access') throw new Error('kein Blatt access')
  return found
}
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const read = (body: unknown) => readCreateRequest({ requestKey: 'k1', content: body })
const named = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `${prefix}${index}`, label: `${prefix} ${index}` }))
/** Die Stufen des Beispiels in der Reihenfolge Rolle für Rolle, wie die Antwort der Fixture sie nennt. */
const levels = () => access.answer.grants.map((grant) => grant.access)
const chosen = () => ({ grants: levels(), reason: access.answer.reason })

describe('access: Form und Fachregeln', () => {
  it('liest das Beispiel aus quick.mjs als Kurztyp ohne Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(access.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(read(row.content)).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('hält die Grenzen aus quick.mjs: je 1 bis 50 Rollen und Ressourcen, Namen bis 2000 Zeichen', () => {
    const content = (roles: unknown, resources: unknown) => ({ type: 'access', roles, resources })
    expect(ok(read(content(named('r', 50), named('d', 1)))).content).toMatchObject({ type: 'access' })
    expect(ok(read(content(named('r', 1), named('d', 50)))).content).toMatchObject({ type: 'access' })
    expect(ok(read(content([{ id: 'a', label: 'x'.repeat(2_000) }], named('d', 1)))).content).toBeDefined()
    expect(read(content(named('r', 51), named('d', 1)))).toMatchObject({ path: '/content/roles', rule: 'too_many' })
    expect(read(content(named('r', 1), named('d', 51)))).toMatchObject({
      path: '/content/resources',
      rule: 'too_many'
    })
    expect(read(content([{ id: 'a', label: 'x'.repeat(2_001) }], named('d', 1)))).toMatchObject({
      path: '/content/roles/0/label',
      rule: 'too_long'
    })
    expect(read(content([{ id: '-a', label: 'A' }], named('d', 1)))).toMatchObject({ path: '/content/roles/0/id' })
  })

  it('lehnt eine Matrix ab, deren volle Antwort nicht in ein Ereignis passt', () => {
    const content = (roles: unknown, resources: unknown) => ({ type: 'access', roles, resources })
    expect(ok(read(content(named('r', 30), named('d', 30)))).content).toMatchObject({ type: 'access' })
    expect(read(content(named('r', 50), named('d', 50)))).toEqual({
      reason: 'invalid_input',
      path: '/content',
      rule: 'too_many'
    })
  })

  it('nimmt kein eigenes Nutzschema an und das Blatt nicht in einem freien Compose-Baum', () => {
    expect(quickTypeOf('access')?.fitsSchema?.(access.example.content, { type: 'object' })).toBe(false)
    const content = { type: 'compose', children: [leaf(), { kind: 'slider', id: 's', label: 'S', min: 0, max: 5 }] }
    expect(read(content)).toEqual({ reason: 'invalid_input', path: '/content/children/0/kind', rule: 'allowed_value' })
  })

  it('zeigt im Rahmen die Matrix mit Rollen und Ressourcen und die Begründung', () => {
    expect(tree().map((node) => node.id)).toEqual(['grants', 'reason'])
    expect(leaf()).toMatchObject({ roles: access.example.content.roles, resources: access.example.content.resources })
  })
})

describe('access: Zellen', () => {
  it('setzt jede Zelle auf kein Zugriff, solange der Nutzer nichts wählt', () => {
    expect(ACCESS_DEFAULT).toBe('none')
    expect(accessLevelsOf(leaf(), undefined)).toEqual(Array(6).fill('none'))
    expect(accessLevelAt(leaf(), undefined, 'guest', 'raw')).toBe('none')
  })

  it('schreibt eine Zelle über Rolle und Ressource, nie über die Stelle in der Anzeige', () => {
    const value = withAccess(leaf(), undefined, 'guest', 'raw', 'read')
    expect(value).toEqual(['none', 'none', 'none', 'none', 'read', 'none'])
    expect(accessLevelAt(leaf(), value, 'guest', 'raw')).toBe('read')
    expect(accessLevelAt(leaf(), value, 'team', 'raw')).toBe('none')
    expect(withAccess(leaf(), value, 'admin', 'raw', 'read')).toBeUndefined()
    expect(withAccess(leaf(), value, 'guest', 'billing', 'read')).toBeUndefined()
  })

  it('nimmt als Entwurf und als Antwort nur je Zelle genau eine bekannte Stufe', () => {
    expect(valueFits(leaf(), levels())).toBe(true)
    expect(draftFits(leaf(), levels())).toBe(true)
    expect(valueFits(leaf(), levels().slice(1))).toBe(false)
    expect(valueFits(leaf(), [...levels(), 'none'])).toBe(false)
    expect(draftFits(leaf(), ['admin', ...levels().slice(1)])).toBe(false)
    expect(draftFits(leaf(), 'read')).toBe(false)
  })
})

describe('access: Vorschlag und Antwort', () => {
  it('verlangt im Beispiel für den Zugriff von Gästen auf Rohdaten eine Begründung', () => {
    const guestRaw = withAccess(leaf(), undefined, 'guest', 'raw', 'read')
    expect(accessPayloadOf(tree(), { grants: guestRaw })).toBeUndefined()
    expect(accessPayloadOf(tree(), { grants: guestRaw, reason: '  ' })).toBeUndefined()
    expect(accessPayloadOf(tree(), { grants: guestRaw, reason: 'Stichprobe' })).toMatchObject({
      reason: 'Stichprobe'
    })
    expect(reasonNeeded([{ access: 'none' }])).toBe(false)
    expect(reasonNeeded([{ access: 'none' }, { access: 'write' }])).toBe(true)
  })

  it('sendet einen Vorschlag ganz ohne Zugriff ohne Begründung, aber erst nach einer Wahl', () => {
    expect(accessPayloadOf(tree(), {})).toBeUndefined()
    const none = withAccess(leaf(), undefined, 'team', 'raw', 'none')
    const payload = accessPayloadOf(tree(), { grants: none })
    expect(payload?.reason).toBe('')
    expect(payload?.grants.every((grant) => grant.access === 'none')).toBe(true)
  })

  it('nennt jede Zelle genau einmal, Rolle für Rolle, auch die ohne Zugriff', () => {
    const payload = accessPayloadOf(tree(), chosen())
    expect(payload).toEqual(access.answer)
    expect(payload?.grants.map((grant) => `${grant.roleId}/${grant.resourceId}`)).toEqual([
      'team/summary',
      'team/raw',
      'team/log',
      'guest/summary',
      'guest/raw',
      'guest/log'
    ])
  })

  it('gibt Vorschau und Host dieselbe Antwort, nur Zellen und Begründung', () => {
    expect(blockPayloadOf('access', tree(), chosen())).toEqual(access.answer)
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: chosen() } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: access.answer })
    expect(Object.keys(access.answer).sort()).toEqual(['grants', 'reason'])
    const unsure = { ...chosen(), reason: '' }
    expect(quickSubmissionOf(open(), { ...shown, selection: { values: unsure } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it.each(access.invalidAnswers.map((row) => [row.name, row] as const))('weist die Antwort ab: %s', (_name, row) => {
    const grants: unknown[] = [...access.answer.grants]
    if ('drop' in row) grants.splice(row.drop, 1)
    if ('replace' in row) grants[row.replace.at] = row.replace.grant
    const payload = { grants, reason: 'reason' in row ? row.reason : access.answer.reason }
    expect(submitResponse(open(), answer(payload), T0)).toMatchObject({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it('nimmt eine Antwort mit Zellen in anderer Reihenfolge an und liest sie als Werte je Blatt zurück', () => {
    const shuffled = { ...access.answer, grants: [...access.answer.grants].reverse() }
    expect(submitResponse(open(), answer(shuffled), T0)).toMatchObject({ event: { payload: shuffled } })
    expect(quickSentValuesOf(access.example.content, shuffled)).toEqual(chosen())
  })

  it('lässt Inhalt, Rollen und Ressourcen nach der Antwort, wie der Agent sie schickte', () => {
    const interaction = open()
    expect(submitResponse(interaction, answer(access.answer), T0)).toMatchObject({
      event: { payload: access.answer }
    })
    expect(interaction.content).toEqual(access.example.content)
  })
})

describe('access: get_docs', () => {
  it('liefert unter quick/access Schema, Antwortvertrag und die Regel zur Begründung', () => {
    const doc = readDoc('quick/access')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/access')
    expect(doc.value).toMatchObject({ schema: { type: 'object', required: ['type', 'roles', 'resources'] } })
    expect(String(doc.value['intent'])).toContain('needs a reason')
    expect(String(doc.value['returns'])).toContain('{grants:[{roleId,resourceId,access:')
  })

  // Die Doku sagt nichts anderes als die Prüfung: Jeder Fall hat eine echte Abweisung der Fixture.
  it('nennt je Fall Pfad und Regel einer echten Abweisung', () => {
    const documented = QUICK_ERRORS.access ?? []
    const rows = [
      ...access.invalid,
      ...access.invalidAnswers,
      { path: '/content', rule: 'too_many' },
      { path: '/content/roles', rule: 'too_many' },
      { path: '/content/resources', rule: 'too_many' }
    ]
    expect(documented.length).toBeGreaterThan(0)
    for (const error of documented) {
      const shape = new RegExp(`^${error.path.replaceAll('<i>', '\\d+')}$`)
      expect(
        rows.some((row) => shape.test(row.path) && row.rule === error.rule),
        error.path
      ).toBe(true)
    }
  })
})
