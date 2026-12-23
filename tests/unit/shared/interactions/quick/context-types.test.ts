// Ticket 45: Die Kurztypen sources, bug und handoff ohne Controller. Form und Fachregeln mit Pfad und Regel, die
// Antwort aus genau den geprüften Feldern, derselbe Rückweg (`values`) wie der Compose-Baum, und der Baum des
// Bausteins passt in den Vertrag des Rahmens.
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { composeNodesSchema } from '@src/shared/interactions/quick/compose-tree'
import { openInteraction, readCreateRequest, reviseInteraction } from '@src/shared/interactions/interaction'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'
import { quickFrameOf, quickSchemaProblem } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { selectable } from '@src/shared/interactions/frame-question'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const TYPES = [
  ['sources', sources],
  ['bug', bug],
  ['handoff', handoff]
] as const

type Fixture = (typeof TYPES)[number][1]

const open = (fixture: Fixture) => openInteraction(iid('i7'), owner, ok(readCreateRequest(fixture.example)))
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const send = (values: unknown) =>
  ({ action: 'send', version: 1, eventId: eid('klick-1'), selection: { values } }) as const

describe('Kurztypen sources, bug und handoff: Form und Fachregeln', () => {
  it.each(TYPES)('führt %s im Verzeichnis und liest das Beispiel als Entscheidung auf Stufe quick', (name, fixture) => {
    expect(QUICK_TYPE_NAMES).toContain(name)
    expect(readCreateRequest(fixture.example)).toMatchObject({ purpose: 'decision', mode: 'blocking', level: 'quick' })
  })

  it.each(TYPES.flatMap(([name, fixture]) => fixture.invalid.map((row) => [name, row.name, row] as const)))(
    '%s weist ab: %s',
    (_type, _name, row) => {
      const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
      expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
    }
  )

  it('übernimmt den Betreff von bug und handoff als Titel, sources hat keinen', () => {
    expect(readCreateRequest(bug.example)).toMatchObject({ title: 'Ein Fehler beim Import' })
    expect(readCreateRequest(handoff.example)).toMatchObject({ title: 'Arbeitsstand weitergeben' })
    expect(ok(readCreateRequest(sources.example)).title).toBeUndefined()
  })

  it.each(TYPES)('%s nimmt kein eigenes Nutzschema an: Die Antwort hat immer die Form des Typs', (_name, fixture) => {
    const schema = { type: 'object', properties: {}, additionalProperties: true } as const
    expect(quickSchemaProblem(fixture.example.content, schema)).toEqual({
      reason: 'invalid_input',
      path: '/schema',
      rule: 'schema_mismatch'
    })
  })

  it('baut für 50 Quellen, 1 und 50 Plattformen einen Baum, den der Vertrag des Rahmens annimmt', () => {
    const many = Array.from({ length: 50 }, (_, index) => ({ id: `q${index}`, label: `Quelle ${index}` }))
    const contents = [
      { type: 'sources', options: many },
      { type: 'bug', subject: 'Import', platforms: many },
      { type: 'bug', subject: 'Import', platforms: many.slice(0, 1) },
      handoff.example.content
    ]
    for (const content of contents) {
      ok(readCreateRequest({ requestKey: 'k1', content }))
      expect(v.safeParse(composeNodesSchema, quickFrameOf(content)?.compose).success, content.type).toBe(true)
    }
    expect(readCreateRequest({ requestKey: 'k1', content: { type: 'sources', options: [...many, many[0]] } })).toEqual({
      reason: 'invalid_input',
      path: '/content/options',
      rule: 'too_many'
    })
    const tooMany = { type: 'bug', subject: 'Import', platforms: [...many, { id: 'extra', label: 'Extra' }] }
    expect(readCreateRequest({ requestKey: 'k1', content: tooMany })).toEqual({
      reason: 'invalid_input',
      path: '/content/platforms',
      rule: 'too_many'
    })
  })
})

describe('sources: nur gewählte, angebotene IDs', () => {
  it('liefert nur sourceIds, ohne Pfade, Inhalte oder Namen nicht gewählter Quellen', () => {
    const sent = ok(quickSubmissionOf(open(sources), send({ sourceIds: ['parser'] })))
    expect(sent.submission).toMatchObject({ payload: { sourceIds: ['parser'] } })
    expect(JSON.stringify(sent.submission['payload'])).toBe('{"sourceIds":["parser"]}')
    expect(JSON.stringify(sent.submission['payload'])).not.toMatch(/pilot|interview|\.csv|\.ts|Zeilen/)
  })

  it.each([
    ['keine Quelle', { sourceIds: [] }, '/payload/sourceIds', 'invalid_value'],
    ['fremde Quelle', { sourceIds: ['secret'] }, '/payload/sourceIds', 'invalid_value'],
    ['doppelte Quelle', { sourceIds: ['pilot', 'pilot'] }, '/payload/sourceIds', 'invalid_value'],
    ['fehlende Liste', {}, '/payload/sourceIds', 'required'],
    ['Pfad als fremdes Feld', { sourceIds: ['pilot'], path: 'C:/x' }, '/payload/path', 'unknown_field']
  ])('weist eine Antwort ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(sources), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('lässt eine Quelle der alten Fassung nach einer Änderung vor der Zustellung scheitern', () => {
    const changed = { type: 'sources', options: [{ id: 'export', label: 'export.ts' }] }
    const revised = ok(reviseInteraction(open(sources), { baseVersion: 1, content: changed }, T0))
    // Die alte Fassung ist veraltet, die alte ID fremd: weder Auswahl noch Antwort kommen durch.
    expect(selectable(revised, { version: 1, leafId: 'sourceIds', value: ['pilot'] }, T0)).toEqual({
      reason: 'conflict',
      path: '/version'
    })
    expect(selectable(revised, { version: 2, leafId: 'sourceIds', value: ['pilot'] }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/value'
    })
    expect(submitResponse(revised, { ...answer({ sourceIds: ['pilot'] }), version: 2 }, T0)).toMatchObject({
      reason: 'invalid_input',
      path: '/payload/sourceIds'
    })
    expect(revised.events).toEqual([])
  })

  it('lässt im Entwurf eine leere Auswahl zu, sendet sie aber nicht', () => {
    expect(selectable(open(sources), { version: 1, leafId: 'sourceIds', value: [] }, T0)).not.toHaveProperty('reason')
    expect(quickSubmissionOf(open(sources), send({ sourceIds: [] }))).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })
})

describe('bug: Plattform und drei nichtleere Texte', () => {
  it('liefert platformId, steps, expected und actual unverändert, mehrzeilig und als Text', () => {
    const sent = ok(quickSubmissionOf(open(bug), send(bug.answer)))
    expect(sent.submission['payload']).toEqual(bug.answer)
    expect(sent.submission).toMatchObject({ payload: { steps: expect.stringContaining('\n2. Import starten\n') } })
  })

  it.each([
    ['unbekannte Plattform', { ...bug.answer, platformId: 'android' }, '/payload/platformId', 'invalid_value'],
    ['leere Schritte', { ...bug.answer, steps: ' \n ' }, '/payload/steps', 'invalid_value'],
    ['fehlendes Ergebnis', { ...bug.answer, actual: undefined }, '/payload/actual', 'required'],
    ['leere Erwartung', { ...bug.answer, expected: '' }, '/payload/expected', 'invalid_value'],
    ['Schritte als Liste', { ...bug.answer, steps: ['a'] }, '/payload/steps', 'invalid_value']
  ])('weist eine Antwort ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(bug), answer(JSON.parse(JSON.stringify(payload))), T0)).toEqual({
      reason: 'invalid_input',
      path,
      rule
    })
  })

  it('lässt im Entwurf ein geleertes Feld zu, sendet es aber nicht', () => {
    expect(selectable(open(bug), { version: 1, leafId: 'steps', value: '' }, T0)).not.toHaveProperty('reason')
    expect(quickSubmissionOf(open(bug), send({ ...bug.answer, steps: '' }))).toMatchObject({ reason: 'invalid_input' })
  })
})

describe('handoff: result, next und owner, open darf leer sein', () => {
  it('liefert die vier Felder; ein fehlendes open kommt als leerer Text', () => {
    const { open: _open, ...rest } = handoff.answer
    const sent = ok(quickSubmissionOf(open(handoff), send(rest)))
    // toEqual: genau diese vier Felder, keins mehr.
    expect(sent.submission['payload']).toEqual({ ...rest, open: '' })
  })

  it('nimmt eine Antwort mit leerem open an und erzeugt genau ein Ereignis an der eigenen Frage', () => {
    const submitted = ok(submitResponse(open(handoff), answer(handoff.answer), T0))
    expect(submitted.interaction.events).toHaveLength(1)
    expect(submitted.event).toMatchObject({ kind: 'answer', payload: handoff.answer })
    // Der Name ist nur Text: keine Freigabe, kein anderer Empfänger, die Frage gehört weiter derselben Session.
    expect(submitted.interaction.owner).toEqual(owner)
    expect(Object.keys(submitted.interaction).sort()).toEqual(Object.keys(open(handoff)).sort())
  })

  it.each([
    ['leeres Ergebnis', { ...handoff.answer, result: ' ' }, '/payload/result', 'invalid_value'],
    ['leerer Verantwortlicher', { ...handoff.answer, owner: '' }, '/payload/owner', 'invalid_value'],
    ['Verantwortlicher mehrzeilig', { ...handoff.answer, owner: 'Mira\nTom' }, '/payload/owner', 'invalid_value'],
    ['fehlender nächster Schritt', { ...handoff.answer, next: undefined }, '/payload/next', 'required'],
    ['Empfänger als fremdes Feld', { ...handoff.answer, to: 'mira' }, '/payload/to', 'unknown_field']
  ])('weist eine Antwort ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(handoff), answer(JSON.parse(JSON.stringify(payload))), T0)).toEqual({
      reason: 'invalid_input',
      path,
      rule
    })
  })
})
