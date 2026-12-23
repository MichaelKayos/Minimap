// Ticket 58: Änderungsfolgen und Testumfang. Von einem geänderten Element rückwärts über uses zu allen Verbrauchern;
// der Nutzer wählt Prüfbereiche unter den erreichbaren. Die Antwort ist {rootId, testIds}: kein Fehlerbefund, kein
// Testlauf.
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
import { describe, expect, it } from 'vitest'
import { QUICK_ERRORS } from '@src/shared/interactions/docs/errors'
import { readDoc } from '@src/shared/interactions/docs'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { consumersOf } from '@src/shared/interactions/quick/compose-impact'
import { IMPACT_FIELDS, impactPayloadOf } from '@src/shared/interactions/quick/impact'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i58'), owner, ok(readCreateRequest(impact.example)))
const tree = () => quickFrameOf(impact.example.content)!.compose!
const nodes = impact.example.content.nodes
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const values = (rootId: string, testIds: string[]) => ({ [IMPACT_FIELDS.root]: rootId, [IMPACT_FIELDS.tests]: testIds })
const fitsValues = (draft: Record<string, unknown>) =>
  quickTypeOf('impact')?.fitsValues?.(impact.example.content, draft as never)

describe('impact: Form und Fachregeln', () => {
  it('liest das Beispiel als Entscheidung ohne Titel, blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(impact.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('hält die Grenzen aus quick.mjs: 50 Elemente, 50 uses je Element, Namen bis 2000 Zeichen', () => {
    const long = 'x'.repeat(2_000)
    const ids = Array.from({ length: 51 }, (_, index) => `n${index}`)
    const node = (id: string, uses: string[] = []) => ({ id, label: long, uses })
    const read = (list: unknown[]) => readCreateRequest({ requestKey: 'k1', content: { type: 'impact', nodes: list } })
    ok(read(ids.slice(0, 50).map((id) => node(id, ids.slice(0, 50)))))
    expect(read(ids.map((id) => node(id)))).toMatchObject({ path: '/content/nodes', rule: 'too_many' })
    expect(read([node('a', ids)])).toMatchObject({ path: '/content/nodes/0/uses', rule: 'too_many' })
    expect(read([{ id: 'a', label: `${long}x`, uses: [] }])).toMatchObject({
      path: '/content/nodes/0/label',
      rule: 'too_long'
    })
  })

  it('nimmt Kreise und Selbstbezüge an', () => {
    ok(readCreateRequest({ requestKey: 'k1', content: impact.cycle }))
  })

  it('nimmt kein eigenes Nutzschema an und die Blätter nicht in einem freien Compose-Baum', () => {
    expect(quickTypeOf('impact')?.fitsSchema?.(impact.example.content, { type: 'object' })).toBe(false)
    for (const leaf of tree()) {
      const content = { type: 'compose', children: [leaf, { kind: 'slider', id: 's', label: 'S', min: 0, max: 5 }] }
      expect(readCreateRequest({ requestKey: 'k1', content })).toEqual({
        reason: 'invalid_input',
        path: '/content/children/0/kind',
        rule: 'allowed_value'
      })
    }
  })
})

describe('impact: Breitensuche über eingehende uses', () => {
  it('liefert vom Parser aus die kürzeste Distanz, auch bei mehreren Pfaden zum Dashboard', () => {
    expect(consumersOf(nodes, 'parser')).toEqual([
      { id: 'parser', distance: 0 },
      { id: 'preview', distance: 1 },
      { id: 'worker', distance: 1 },
      { id: 'report', distance: 2 },
      { id: 'dashboard', distance: 2 }
    ])
  })

  it('erreicht vom Dashboard aus nur das Dashboard selbst', () => {
    expect(consumersOf(nodes, 'dashboard')).toEqual([{ id: 'dashboard', distance: 0 }])
  })

  it('endet bei Kreisen und Selbstbezug und nennt jede ID einmal', () => {
    expect(consumersOf(impact.cycle.nodes, 'a')).toEqual([
      { id: 'a', distance: 0 },
      { id: 'b', distance: 1 },
      { id: 'c', distance: 2 }
    ])
  })

  it('kennt kein unbekanntes Element', () => {
    expect(consumersOf(nodes, 'missing')).toEqual([])
  })
})

describe('impact: Auswahl und Antwort', () => {
  it('zeigt im Rahmen Graph und Prüfbereiche ohne Vorauswahl', () => {
    expect(tree().map((node) => node.id)).toEqual([IMPACT_FIELDS.root, IMPACT_FIELDS.tests])
    expect(impactPayloadOf(tree(), {})).toBeUndefined()
  })

  it('gibt Vorschau und Host dieselbe Antwort mit genau rootId und testIds in der Reihenfolge der Distanz', () => {
    const chosen = values('parser', ['dashboard', 'preview', 'report'])
    expect(impactPayloadOf(tree(), chosen)).toEqual(impact.answer)
    expect(Object.keys(impactPayloadOf(tree(), chosen) ?? {})).toEqual(['rootId', 'testIds'])
    expect(blockPayloadOf('impact', tree(), chosen)).toEqual(impact.answer)
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: chosen } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: impact.answer })
  })

  it('entfernt beim Wechsel vom Parser zum Dashboard nicht erreichbare Bereiche aus dem Ergebnis', () => {
    const switched = values('dashboard', ['preview', 'report', 'dashboard'])
    expect(impactPayloadOf(tree(), switched)).toEqual({ rootId: 'dashboard', testIds: ['dashboard'] })
    expect(impactPayloadOf(tree(), values('dashboard', ['preview', 'report']))).toBeUndefined()
  })

  it('braucht zum Senden mindestens eine gültige Auswahl', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    for (const draft of [values('parser', []), { [IMPACT_FIELDS.root]: 'parser' }, values('dashboard', ['worker'])]) {
      expect(impactPayloadOf(tree(), draft)).toBeUndefined()
      expect(quickSubmissionOf(open(), { ...shown, selection: { values: draft } })).toEqual({
        reason: 'invalid_input',
        path: '/selection'
      })
    }
  })

  it('nimmt als Entwurf nur erreichbare Bereiche eines bekannten Ausgangspunkts an', () => {
    expect(fitsValues({})).toBe(true)
    expect(fitsValues(values('parser', []))).toBe(true)
    expect(fitsValues(values('parser', ['report', 'dashboard']))).toBe(true)
    expect(fitsValues(values('dashboard', ['report']))).toBe(false)
    expect(fitsValues(values('missing', []))).toBe(false)
    expect(fitsValues({ [IMPACT_FIELDS.tests]: ['parser'] })).toBe(false)
    expect(fitsValues(values('parser', ['report', 'report']))).toBe(false)
    expect(fitsValues({ ...values('parser', []), run: 'all' })).toBe(false)
  })

  it('liest eine gesendete Antwort als Werte zurück', () => {
    expect(quickSentValuesOf(impact.example.content, impact.answer)).toEqual(
      values(impact.answer.rootId, impact.answer.testIds)
    )
  })
})

describe('impact: Prüfung im Host', () => {
  it('nimmt die Beispielantwort an, auch in anderer Reihenfolge', () => {
    expect(submitResponse(open(), answer(impact.answer), T0)).toMatchObject({ event: { payload: impact.answer } })
    const reordered = { ...impact.answer, testIds: [...impact.answer.testIds].reverse() }
    expect(submitResponse(open(), answer(reordered), T0)).toMatchObject({ event: { payload: reordered } })
  })

  it.each([
    ['ohne Ausgangspunkt', { testIds: ['parser'] }, '/payload/rootId', 'required'],
    ['unbekannter Ausgangspunkt', { rootId: 'missing', testIds: ['parser'] }, '/payload/rootId', 'known_option'],
    ['keine Auswahl', { rootId: 'parser', testIds: [] }, '/payload/testIds', 'too_few'],
    ['doppelte Auswahl', { rootId: 'parser', testIds: ['parser', 'parser'] }, '/payload/testIds/1', 'unique_ids'],
    [
      'nicht erreichbar',
      { rootId: 'dashboard', testIds: ['dashboard', 'worker'] },
      '/payload/testIds/1',
      'known_option'
    ],
    ['fremdes Feld', { ...impact.answer, run: true }, '/payload/run', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})

describe('impact: get_docs', () => {
  it('liefert unter quick/impact Schema, Antwortvertrag und die Fehlerfälle, die der Server wirklich meldet', () => {
    const doc = readDoc('quick/impact')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/impact')
    expect(doc.value).toMatchObject({
      returns: '{rootId,testIds}',
      schema: { type: 'object', required: ['type', 'nodes'] }
    })
    const documented = QUICK_ERRORS.impact ?? []
    for (const row of impact.invalid.filter((each) => ['fehlende Referenz', 'doppelte ID'].includes(each.name))) {
      const shape = (path: string) => new RegExp(`^${path.replaceAll('<i>', '\\d+')}$`)
      expect(documented.some((error) => shape(error.path).test(row.path) && error.rule === row.rule)).toBe(true)
    }
    for (const error of documented.filter((each) => each.path.startsWith('/content'))) {
      const shape = new RegExp(`^${error.path.replaceAll('<i>', '\\d+')}$`)
      expect(impact.invalid.some((row) => shape.test(row.path) && row.rule === error.rule)).toBe(true)
    }
    for (const [payload, path] of [
      [{ rootId: 'missing', testIds: ['parser'] }, '/payload/rootId'],
      [{ rootId: 'parser', testIds: [] }, '/payload/testIds'],
      [{ rootId: 'dashboard', testIds: ['worker'] }, '/payload/testIds/<i>']
    ] as const) {
      const got = submitResponse(open(), answer(payload), T0)
      if (!('rule' in got)) throw new Error('keine Ablehnung')
      expect(documented).toContainEqual(expect.objectContaining({ path, rule: got.rule }))
    }
  })

  it('beschreibt die Antwort als Prüfumfang ohne Fehlerbefund und ohne Testlauf', () => {
    const doc = readDoc('quick/impact')
    if (!('value' in doc)) throw new Error('kein Abschnitt quick/impact')
    expect(String(doc.value['intent'])).toMatch(/not a confirmed failure/)
    expect(String(doc.value['intent'])).toMatch(/starts no tests/)
  })
})
