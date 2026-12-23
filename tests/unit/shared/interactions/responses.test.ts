// Kriterium 3: Wiederholung, konkurrierende Version und Korrektur ergeben eindeutige Ereignisse.
// Eigene Antwort bleibt außerhalb des Auswahlschemas.
import { describe, expect, it } from 'vitest'
import { checkAnswer, readAnswerSchema } from '@src/shared/interactions/answer-schema'
import { closeInteraction, reviseInteraction } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { choiceArgs, eid, ok, opened, T0 } from './interactions.testutil'

const answer = (optionId: string, eventId = 'e1', version = 1) => ({
  eventId,
  version,
  kind: 'answer',
  payload: { optionId }
})

const answered = () => ok(submitResponse(opened(), answer('pilot'), T0)).interaction

describe('Wiederholung', () => {
  it('erzeugt mit derselben eventId kein zweites Ereignis, auch nach einem Fensterwechsel', () => {
    const first = ok(submitResponse(opened(), answer('pilot'), T0))
    const again = ok(submitResponse(first.interaction, answer('pilot'), T0 + 5_000))
    expect(again.repeated).toBe(true)
    expect(again.event).toBe(first.event)
    expect(again.interaction).toBe(first.interaction)
    expect(again.interaction.events).toHaveLength(1)
  })

  it('erkennt die Wiederholung unabhängig von der Reihenfolge der Schlüssel', () => {
    const first = ok(submitResponse(opened(), answer('pilot'), T0))
    const reordered = { payload: { optionId: 'pilot' }, kind: 'answer', version: 1, eventId: 'e1' }
    expect(ok(submitResponse(first.interaction, reordered, T0)).repeated).toBe(true)
  })

  it('gibt die Wiederholung auch nach dem Schließen zurück, statt sie abzuweisen', () => {
    const first = ok(submitResponse(opened(), answer('pilot'), T0))
    const closed = ok(closeInteraction(first.interaction, { revision: 2, reason: 'cancelled' }, eid('c1')))
    expect(ok(submitResponse(closed.interaction, answer('pilot'), T0)).event).toBe(first.event)
  })

  it('weist dieselbe eventId mit anderem Inhalt als conflict ab', () => {
    expect(submitResponse(answered(), answer('all'), T0)).toEqual({ reason: 'conflict', path: '/eventId' })
  })

  it('weist eine zweite Antwort mit neuer eventId als conflict ab: ändern geht nur über eine Korrektur', () => {
    expect(submitResponse(answered(), answer('all', 'e2'), T0)).toEqual({ reason: 'conflict', path: '/kind' })
  })
})

describe('konkurrierende Version', () => {
  it('bindet die Antwort an die gezeigte Fassung; eine andere Fassung ist conflict', () => {
    const interaction = opened()
    const revised = reviseInteraction(interaction, { baseVersion: 1, content: interaction.content }, T0)
    const current = ok(revised)
    expect(current).toMatchObject({ version: 2, revision: 2, state: 'pending' })
    expect(submitResponse(current, answer('pilot'), T0)).toEqual({ reason: 'conflict', path: '/version' })
    const confirmed = ok(submitResponse(current, answer('pilot', 'e2', 2), T0))
    expect(confirmed.event).toMatchObject({ version: 2, sequence: 1, eventId: 'e2' })
  })

  it('verlangt nach einer neuen Fassung eine erneute Bestätigung, ohne das alte Ereignis zu ändern', () => {
    const before = answered()
    const after = ok(reviseInteraction(before, { baseVersion: 1, content: before.content }, T0))
    expect(after.state).toBe('pending')
    expect(after.events).toEqual(before.events)
    expect(after.events[0]).toMatchObject({ version: 1 })
  })

  it('weist eine Änderung auf veralteter Fassung als conflict ab', () => {
    const current = ok(reviseInteraction(opened(), { baseVersion: 1, content: opened().content }, T0))
    expect(reviseInteraction(current, { baseVersion: 1, content: current.content }, T0)).toEqual({
      reason: 'conflict',
      path: '/baseVersion'
    })
  })

  it('weist das Schließen mit veralteter Revision als conflict ab', () => {
    expect(closeInteraction(answered(), { revision: 1, reason: 'cancelled' }, eid('c1'))).toEqual({
      reason: 'conflict',
      path: '/revision'
    })
  })
})

describe('Korrektur', () => {
  const correction = (supersedes: string, eventId = 'e2', payload: object = { answer: { optionId: 'all' } }) => ({
    eventId,
    version: 1,
    kind: 'correction',
    supersedes,
    payload
  })

  it('ist ein neues Ereignis mit Bezug zum Original; das Original bleibt unverändert', () => {
    const before = answered()
    const corrected = ok(submitResponse(before, correction('e1'), T0))
    expect(corrected.event).toMatchObject({ kind: 'correction', sequence: 2, eventId: 'e2', supersedes: 'e1' })
    expect(corrected.interaction.events[0]).toEqual(before.events[0])
    expect(corrected.interaction).toMatchObject({ state: 'answered', revision: 3 })
  })

  it('ersetzt jedes Ergebnis höchstens einmal; die nächste Korrektur bezieht sich auf die letzte', () => {
    const once = ok(submitResponse(answered(), correction('e1'), T0)).interaction
    expect(submitResponse(once, correction('e1', 'e3'), T0)).toEqual({ reason: 'conflict', path: '/supersedes' })
    const twice = ok(submitResponse(once, correction('e2', 'e3', { answer: { optionId: 'pilot' } }), T0))
    expect(twice.event).toMatchObject({ sequence: 3, supersedes: 'e2' })
  })

  it('weist einen Bezug auf ein unbekanntes oder nicht korrigierbares Ereignis als conflict ab', () => {
    expect(submitResponse(answered(), correction('e9'), T0)).toEqual({ reason: 'conflict', path: '/supersedes' })
    const asked = ok(
      submitResponse(answered(), { eventId: 'r1', version: 1, kind: 'request', payload: { action: 'explain' } }, T0)
    ).interaction
    expect(submitResponse(asked, correction('r1'), T0)).toEqual({ reason: 'conflict', path: '/supersedes' })
  })

  it('prüft die korrigierte Antwort gegen das Nutzschema', () => {
    expect(submitResponse(answered(), correction('e1', 'e2', { answer: { optionId: 'none' } }), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/answer/optionId',
      rule: 'invalid_value'
    })
  })

  it('macht mit eigenem Text nichts automatisch rückgängig (Q27)', () => {
    const corrected = ok(submitResponse(answered(), correction('e1', 'e2', { text: 'Doch erst intern' }), T0))
    expect(corrected.interaction.state).toBe('answered')
  })
})

describe('eigene Antwort', () => {
  const custom = (text: string, eventId = 'e1') => ({ eventId, version: 1, kind: 'custom_answer', payload: { text } })

  it('bleibt außerhalb des Auswahlschemas und erfüllt keine Pflichtauswahl', () => {
    const interaction = opened()
    const submitted = ok(submitResponse(interaction, custom('Erst intern, dann alle'), T0))
    expect(submitted.event.payload).toEqual({ text: 'Erst intern, dann alle' })
    expect(submitted.interaction.state).toBe('pending')
    expect(interaction.schema && checkAnswer(interaction.schema, submitted.event.payload)).toEqual({
      reason: 'invalid_input',
      path: '/optionId',
      rule: 'invalid_value'
    })
  })

  it('lässt die Auswahl danach weiter zu', () => {
    const afterCustom = ok(submitResponse(opened(), custom('Vielleicht beides'), T0)).interaction
    const chosen = ok(submitResponse(afterCustom, answer('pilot', 'e2'), T0))
    expect(chosen.interaction.state).toBe('answered')
    expect(chosen.event.sequence).toBe(2)
  })

  it('weist leeren oder zu langen Text ab', () => {
    expect(submitResponse(opened(), custom(' \n '), T0)).toEqual({ reason: 'invalid_input', path: '/payload/text' })
    expect(submitResponse(opened(), custom('x'.repeat(2_001)), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/text'
    })
  })

  it('ist auch bei festen Optionen ohne Nutzschema möglich (Q26)', () => {
    const plain = opened({ requestKey: 'k1', content: choiceArgs.content })
    expect(ok(submitResponse(plain, custom('Keine der beiden'), T0)).event.kind).toBe('custom_answer')
  })
})

describe('Antworten und Nutzschema', () => {
  it('weist eine Antwort außerhalb des Schemas mit Feldpfad ab, ohne ihren Inhalt zu spiegeln', () => {
    expect(submitResponse(opened(), answer('bottom'), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/optionId',
      rule: 'invalid_value'
    })
  })

  it('nimmt Rückfrage und Kommentar an, ohne die Frage zu schließen; jede hat ihre eigene Sequenz', () => {
    const request = { eventId: 'r1', version: 1, kind: 'request', payload: { action: 'research' } }
    const feedback = { eventId: 'f1', version: 1, kind: 'feedback', payload: { anchor: 'option:all', comment: 'Wer?' } }
    const asked = ok(submitResponse(opened(), request, T0))
    const commented = ok(submitResponse(asked.interaction, feedback, T0))
    expect(commented.interaction.state).toBe('pending')
    expect(commented.interaction.events.map((event) => [event.sequence, event.eventId])).toEqual([
      [1, 'r1'],
      [2, 'f1']
    ])
  })

  it('schließt mit Ablehnen ab; danach ist jede neue Antwort closed', () => {
    const declined = ok(submitResponse(opened(), { eventId: 'd1', version: 1, kind: 'declined', payload: {} }, T0))
    expect(declined.interaction.state).toBe('declined')
    expect(submitResponse(declined.interaction, answer('pilot'), T0)).toEqual({ reason: 'closed' })
  })

  it('lehnt nach einer Antwort nicht ab: dafür gibt es die Korrektur', () => {
    const decline = { eventId: 'd1', version: 1, kind: 'declined', payload: {} }
    expect(submitResponse(answered(), decline, T0)).toEqual({ reason: 'conflict', path: '/kind' })
  })

  it('lässt expired und closed nur vom Host erzeugen', () => {
    for (const kind of ['expired', 'closed'] as const) {
      const payload = kind === 'closed' ? { reason: 'cancelled' } : {}
      expect(submitResponse(opened(), { eventId: 'x1', version: 1, kind, payload }, T0)).toEqual({
        reason: 'unsupported',
        path: '/kind'
      })
    }
  })

  it('weist eine Übermittlung ab, die kein Objekt ist', () => {
    expect(submitResponse(opened(), 'pilot', T0)).toEqual({ reason: 'invalid_input', path: '' })
  })
})

describe('begrenztes Nutzschema', () => {
  const read = (schema: unknown) => readAnswerSchema(schema)

  it('prüft nur eigene Felder: geerbte Namen wie constructor oder toString zählen nicht', () => {
    const schema = ok(read(choiceArgs.schema))
    expect(checkAnswer(schema, { optionId: 'pilot', constructor: 'x' })).toEqual({
      reason: 'invalid_input',
      path: '/constructor',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { optionId: 'pilot', toString: 'x' })).toEqual({
      reason: 'invalid_input',
      path: '/toString',
      rule: 'invalid_value'
    })
    const open = ok(read({ type: 'object', properties: { a: { type: 'string' } }, required: ['a'] }))
    expect(checkAnswer(open, JSON.parse('{"__proto__": {"a": "x"}}'))).toEqual({
      reason: 'invalid_input',
      path: '/a',
      rule: 'invalid_value'
    })
  })

  it('weist geerbte Namen in required und Feldnamen wie __proto__ ab', () => {
    const inherited = { type: 'object', properties: { a: { type: 'string' } }, required: ['toString'] }
    expect(read(inherited)).toEqual({ reason: 'invalid_input', path: '/schema/required', rule: 'known_option' })
    for (const name of ['__proto__', 'constructor', 'prototype']) {
      const schema = JSON.parse(`{"type":"object","properties":{"${name}":{"type":"string"}}}`)
      expect(read(schema)).toMatchObject({ reason: 'invalid_input' })
    }
  })

  it('prüft Objekte, Listen, Texte, Zahlen und Wahrheitswerte', () => {
    const schema = ok(
      read({
        type: 'object',
        properties: {
          ids: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 8 }, minItems: 1, uniqueItems: true },
          weight: { type: 'integer', minimum: 0, maximum: 5 },
          share: { type: 'number', minimum: 0, maximum: 1 },
          locked: { type: 'boolean' },
          mode: { const: 'fast' }
        },
        required: ['ids'],
        additionalProperties: false
      })
    )
    const valid = { ids: ['a', 'b'], weight: 5, share: 0.5, locked: true, mode: 'fast' }
    expect(checkAnswer(schema, valid)).toBeUndefined()
    expect(checkAnswer(schema, { ...valid, ids: [] })).toEqual({
      reason: 'invalid_input',
      path: '/ids',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, ids: ['a', 'a'] })).toEqual({
      reason: 'invalid_input',
      path: '/ids',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, ids: [''] })).toEqual({
      reason: 'invalid_input',
      path: '/ids/0',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, weight: 2.5 })).toEqual({
      reason: 'invalid_input',
      path: '/weight',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, share: 2 })).toEqual({
      reason: 'invalid_input',
      path: '/share',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, locked: 'yes' })).toEqual({
      reason: 'invalid_input',
      path: '/locked',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, mode: 'slow' })).toEqual({
      reason: 'invalid_input',
      path: '/mode',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { ...valid, extra: 1 })).toEqual({
      reason: 'invalid_input',
      path: '/extra',
      rule: 'invalid_value'
    })
    expect(checkAnswer(schema, { weight: 1 })).toEqual({ reason: 'invalid_input', path: '/ids', rule: 'invalid_value' })
    expect(checkAnswer(schema, [valid])).toEqual({ reason: 'invalid_input', path: '', rule: 'invalid_value' })
  })

  it('lässt weitere Felder ohne additionalProperties wie in JSON Schema zu', () => {
    const schema = ok(read({ type: 'object', properties: { a: { type: 'string' } } }))
    expect(checkAnswer(schema, { a: 'x', b: 1 })).toBeUndefined()
  })

  it('begrenzt Tiefe und Knotenzahl mit limit_exceeded', () => {
    let deep: object = { type: 'string' }
    for (let level = 0; level < 6; level += 1) deep = { type: 'object', properties: { a: deep } }
    expect(read(deep)).toEqual({
      reason: 'limit_exceeded',
      path: '/schema/properties/a/properties/a/properties/a/properties/a/properties/a/properties/a'
    })
    const wide = {
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: 40 }, (_, index) => [
          `p${index}`,
          {
            type: 'object',
            properties: {
              a: { type: 'string' },
              b: { type: 'string' },
              c: { type: 'string' },
              d: { type: 'string' },
              e: { type: 'string' }
            }
          }
        ])
      )
    }
    expect(read(wide)).toMatchObject({ reason: 'limit_exceeded' })
  })

  it('weist mehr als 50 Felder und falsche Grenzen mit invalid_input ab', () => {
    const many = Object.fromEntries(Array.from({ length: 51 }, (_, index) => [`p${index}`, { type: 'boolean' }]))
    expect(read({ type: 'object', properties: many })).toEqual({
      reason: 'invalid_input',
      path: '/schema/properties',
      rule: 'invalid_value'
    })
    const negative = { type: 'object', properties: { a: { type: 'string', minLength: -1 } } }
    expect(read(negative)).toEqual({
      reason: 'invalid_input',
      path: '/schema/properties/a/minLength',
      rule: 'out_of_range'
    })
    expect(read('object')).toEqual({ reason: 'invalid_input', path: '/schema', rule: 'wrong_type' })
    expect(read({ type: 7 })).toEqual({ reason: 'invalid_input', path: '/schema/type', rule: 'wrong_type' })
  })
})
