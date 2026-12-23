// Ticket 42: Kurzformat choice ohne Controller. Normalisierung eines Aufrufs mit nur requestKey und content,
// Korrekturregeln ohne Eingabewerte, Antwort { optionId } und der Rückweg aus dem App-Rahmen (Q89).
import quick from '@fixtures/agent-driven-interactions/quick/choice.json'
import { describe, expect, it } from 'vitest'
import { requestFingerprint } from '@src/shared/interactions/request-keys'
import {
  openInteraction,
  readCreateRequest,
  reviseInteraction,
  type Interaction
} from '@src/shared/interactions/interaction'
import { QUICK_TYPE_NAMES, quickTypeOf } from '@src/shared/interactions/quick'
import type { AnswerSchema } from '@src/shared/interactions/answer-schema'
import { quickSchemaProblem } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { choiceArgs, eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = (args: Record<string, unknown> = quick.example) =>
  openInteraction(iid('i7'), owner, ok(readCreateRequest(args)))

const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })

describe('Kurzformat choice: Normalisierung', () => {
  it('ergänzt zu requestKey und content Titel, Zweck, Modus, Stufe und Wartefrist', () => {
    expect(readCreateRequest(quick.example)).toEqual({
      requestKey: 'release-1',
      purpose: 'decision',
      mode: 'blocking',
      level: 'quick',
      title: 'Wer soll zuerst testen?',
      content: quick.example.content,
      waitMs: 0
    })
  })

  it('verwendet ein eigenes Nutzschema nicht, wenn keines kommt, und leitet keins in die Interaktion ab', () => {
    expect(open().schema).toBeUndefined()
  })

  it('ist unabhängig von Wartefrist und Schlüsselreihenfolge derselbe Fingerabdruck', () => {
    const read = ok(readCreateRequest({ ...quick.example, waitMs: 30_000 }))
    const again = ok(readCreateRequest({ content: { ...quick.example.content }, requestKey: 'release-1' }))
    expect(requestFingerprint({ ...read })).toBe(requestFingerprint({ ...again }))
  })

  it('nimmt 0 und 30 000 ms an und weist 30 001 ms mit Feldpfad und Regel ab', () => {
    expect(readCreateRequest({ ...quick.example, waitMs: 0 })).toMatchObject({ waitMs: 0 })
    expect(readCreateRequest({ ...quick.example, waitMs: 30_000 })).toMatchObject({ waitMs: 30_000 })
    expect(readCreateRequest({ ...quick.example, waitMs: 30_001 })).toEqual({
      reason: 'invalid_input',
      path: '/waitMs',
      rule: 'out_of_range'
    })
  })

  it.each(quick.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
    // Kein Eingabewert im Fehler: nur Grund, Pfad und Regel aus der geschlossenen Menge.
    expect(Object.keys(refused).sort()).toEqual(['path', 'reason', 'rule'])
  })

  it('gibt jedem registrierten Kurztyp eine Frage für seinen Baustein im App-Rahmen (Ticket 11)', () => {
    // Ohne `frame` hätte ein angebotener Typ keinen sichtbaren Baustein; die Komponente erzwingt `QuickBlock.vue`.
    for (const name of QUICK_TYPE_NAMES) expect(quickTypeOf(name)?.frame, name).toBeTypeOf('function')
  })

  it('führt choice im Verzeichnis der Kurztypen', () => {
    expect(QUICK_TYPE_NAMES).toContain('choice')
    expect(quickTypeOf('choice')?.type).toBe('choice')
    expect(quickTypeOf('kanban')).toBeUndefined()
  })
})

describe('Kurzformat choice: Antwort und Rückweg', () => {
  it('nimmt { optionId } aus den angebotenen IDs als Antwort', () => {
    const submitted = ok(submitResponse(open(), answer({ optionId: 'pilot' }), T0))
    expect(submitted.interaction.state).toBe('answered')
    expect(submitted.event).toMatchObject({ kind: 'answer', payload: { optionId: 'pilot' } })
  })

  it.each([
    ['unbekannte Option', { optionId: 'left' }, '/payload/optionId', 'known_option'],
    ['fehlende Option', {}, '/payload/optionId', 'required'],
    ['fremdes Feld', { optionId: 'pilot', note: 'x' }, '/payload/note', 'unknown_field']
  ])('weist eine Antwort ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })

  it('lässt dem ausführlichen v1-Aufruf mit eigenem Nutzschema sein bisheriges Ergebnis', () => {
    // vertrag.md, ausführliches Beispiel: eigener Titel, Antwort unter `variant` statt `optionId`.
    const schema = {
      type: 'object',
      properties: { variant: { enum: ['pilot', 'all'] } },
      required: ['variant'],
      additionalProperties: false
    }
    const detailed = open({ ...quick.example, title: 'Freigabe', schema })
    expect(detailed).toMatchObject({ title: 'Freigabe', schema })
    const send = { action: 'send', version: 1, eventId: eid('klick-1'), selection: { optionId: 'all' } } as const
    const raw = ok(quickSubmissionOf(detailed, send))
    const submitted = ok(submitResponse(detailed, raw.submission, T0))
    expect(submitted.event).toMatchObject({ kind: 'answer', payload: { variant: 'all' } })
    expect(submitResponse(detailed, answer({ optionId: 'all' }, 'e2'), T0)).toMatchObject({ reason: 'invalid_input' })
    // Mit dem Nutzschema aus dem Testbestand (optionId) bleibt es bei { optionId }.
    const withOptionId = open(choiceArgs)
    const chosen = ok(quickSubmissionOf(withOptionId, send))
    expect(chosen.submission).toMatchObject({ payload: { optionId: 'all' } })
  })

  it.each([
    ['ohne additionalProperties und required', { variant: { enum: ['pilot', 'all'] } }, 'variant'],
    [
      'zwei passende Felder, das mit enum zuerst',
      { note: { type: 'string' }, variant: { enum: ['pilot', 'all'] } },
      'variant'
    ],
    ['ohne passendes Feld bleibt optionId', { note: { type: 'integer' } }, 'optionId'],
    // Ticket 11: ein Feld `optionId` geht freien Feldern vor, ein enum-Feld bleibt vorn.
    ['optionId vor einem freien Textfeld', { note: { type: 'string' }, optionId: { type: 'string' } }, 'optionId'],
    ['enum vor optionId', { optionId: { type: 'string' }, variant: { enum: ['pilot', 'all'] } }, 'variant'],
    // Ein Name, der keine lokale ID ist, taugt nicht als Feld der Frage im Rahmen.
    ['kein Feld mit Leerzeichen', { 'mein feld': { enum: ['pilot', 'all'] } }, 'optionId']
  ])('formt die Antwort nach dem eigenen Nutzschema: %s', (_name, properties, key) => {
    const detailed = open({ ...quick.example, schema: { type: 'object', properties } })
    const send = { action: 'send', version: 1, eventId: eid('klick-1'), selection: { optionId: 'pilot' } } as const
    expect(ok(quickSubmissionOf(detailed, send)).submission).toMatchObject({ payload: { [key]: 'pilot' } })
  })

  it('zeigt im Baustein das Antwortfeld als Frage, Beschreibung und Empfehlung ohne Vorauswahl (Ticket 11)', () => {
    const content = {
      ...quick.example.content,
      options: [
        { id: 'pilot', label: 'Pilotteam', description: 'Zehn Leute' },
        { id: 'all', label: 'Alle' }
      ],
      recommendedId: 'pilot'
    }
    const choice = quickTypeOf('choice')!
    expect(choice.frame?.(ok(readCreateRequest({ ...quick.example, content })).content)).toEqual({
      question: {
        id: 'optionId',
        text: 'Wer soll zuerst testen?',
        options: [
          { id: 'pilot', label: 'Pilotteam', description: 'Zehn Leute' },
          { id: 'all', label: 'Alle' }
        ]
      },
      recommendedId: 'pilot'
    })
    // Ein zweites Pflichtfeld: Keine Auswahl allein ergibt eine Antwort, der Baustein zeigt nichts, `/schema` lehnt ab.
    const both: AnswerSchema = {
      type: 'object',
      properties: { variant: { enum: ['pilot', 'all'] }, note: { type: 'string' } },
      required: ['variant', 'note']
    }
    expect(choice.frame?.(quick.example.content, both)).toBeUndefined()
    expect(quickSchemaProblem(quick.example.content, both)).toEqual({
      reason: 'invalid_input',
      path: '/schema',
      rule: 'schema_mismatch'
    })
  })

  it('lässt einen aus der Frage ergänzten Titel der neuen Fassung folgen, einen eigenen nicht', () => {
    const changed = { ...quick.example.content, question: 'Wer testet zuletzt?' }
    const revised = (interaction: Interaction) =>
      ok(reviseInteraction(interaction, { baseVersion: 1, content: changed }, T0))
    expect(revised(open()).title).toBe('Wer testet zuletzt?')
    expect(revised(open({ ...quick.example, title: 'Freigabe' })).title).toBe('Freigabe')
  })

  it('macht aus der Auswahl im Baustein die Übermittlung { optionId }', () => {
    const send = { action: 'send', version: 1, eventId: eid('klick-1'), selection: { optionId: 'all' } } as const
    expect(quickSubmissionOf(open(), send)).toEqual({
      submission: { eventId: 'klick-1', version: 1, kind: 'answer', payload: { optionId: 'all' } }
    })
    expect(quickSubmissionOf(open(), { ...send, selection: { optionId: 'left' } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it.each([
    ['Ablehnung', { action: 'decline' }, 'declined', {}],
    ['Freitext', { action: 'own', text: 'Erst nach dem Release' }, 'custom_answer', { text: 'Erst nach dem Release' }]
  ] as const)('wählt bei %s keine Option', (_name, action, kind, payload) => {
    const send = { ...action, version: 1, eventId: eid('klick-2') }
    const raw = ok(quickSubmissionOf(open(), send))
    const submitted = ok(submitResponse(open(), raw.submission, T0))
    expect(submitted.event).toMatchObject({ kind, payload })
    expect(submitted.event.payload).not.toHaveProperty('optionId')
    expect(submitted.interaction.state).not.toBe('answered')
  })
})
