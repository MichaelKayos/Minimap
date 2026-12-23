// Ticket 15: Kurztyp grilling. Schritte mit stabilen IDs und Bedingungen auf frühere Schritte, Antwort mit nur
// aktiven, bestätigten Antworten; Senden nur der gezeigten Vorschau, Rückfrage ohne Entwurf.
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { draftOfView, draftView, frameItemOf, type LocalDraft } from '@src/shared/interactions/frame'
import { selectable } from '@src/shared/interactions/frame-question'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { QUICK_ERRORS } from '@src/shared/interactions/docs/errors'
import { checkQuestionModel } from '@src/shared/interactions/model-check'
import { QUICK_TYPE_NAMES, quickTypeOf } from '@src/shared/interactions/quick'
import { applyGrillingOp, EMPTY_ROUND, roundOf, type GrillingOp } from '@src/shared/interactions/quick/grilling-round'
import { researchSubmission } from '@src/shared/interactions/quick/grilling-research'
import { grillingFrameSchema, modelOf } from '@src/shared/interactions/quick/grilling-steps'
import { quickSchemaProblem } from '@src/shared/interactions/quick/read'
import { quickFrameSubmission } from '@src/shared/interactions/quick/submission'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = (request: unknown = quick.example) => openInteraction(iid('i15'), owner, ok(readCreateRequest(request)))
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const frame = v.parse(grillingFrameSchema, quick.example.content)

/** Der Entwurf nach den lokalen Schritten. */
function drafted(...ops: GrillingOp[]): LocalDraft {
  const round = ops.reduce((draft, op) => applyGrillingOp(frame, draft, op) ?? draft, EMPTY_ROUND)
  return { version: 1, round }
}

const finished = drafted(
  { op: 'choose', stepId: 'audience', optionId: 'pilot' },
  { op: 'next', stepId: 'audience' },
  { op: 'own', stepId: 'feedback', text: 'Beides, je nach Schwere' },
  { op: 'next', stepId: 'feedback' },
  { op: 'choose', stepId: 'duration', optionId: 'week' },
  { op: 'comment', stepId: 'duration', text: 'Bei Bedarf verlängern' },
  { op: 'next', stepId: 'duration' }
)

describe('Kurztyp grilling: Inhalt', () => {
  it('nimmt das Beispiel aus quick.mjs an und führt grilling im Verzeichnis', () => {
    expect(QUICK_TYPE_NAMES).toContain('grilling')
    expect(readCreateRequest(quick.minimal)).toMatchObject({
      level: 'quick',
      purpose: 'decision',
      title: 'Wer erhält die erste Version?'
    })
    expect(readCreateRequest(quick.example)).toMatchObject({ title: 'Release planen' })
  })

  it.each(quick.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest({ requestKey: 'k1', content: row.content })).toEqual({
      reason: 'invalid_input',
      path: row.path,
      rule: row.rule
    })
  })

  it('ergibt ein Fragemodell ohne Befund der Veröffentlichungsprüfung (26)', () => {
    expect(checkQuestionModel(modelOf(frame))).toEqual([])
  })

  it('nimmt kein eigenes Nutzschema an', () => {
    expect(quickSchemaProblem(quick.example.content, { type: 'object' })).toMatchObject({ path: '/schema' })
  })

  it('zeigt im Baustein die Schritte, ohne Option und ohne Vorauswahl', () => {
    expect(quickTypeOf('grilling')?.frame?.(ok(readCreateRequest(quick.example)).content)).toEqual({
      question: { id: 'answers', text: 'Release planen', options: [] },
      grilling: frame
    })
  })
})

describe('Kurztyp grilling: Antwort', () => {
  it('nimmt Option, eigenen Text und Kommentar auf dem aktiven Pfad an', () => {
    const submitted = ok(submitResponse(open(), answer(quick.answer), T0))
    expect(submitted.event).toMatchObject({ kind: 'answer', payload: quick.answer })
  })

  it.each([
    ['fremder Schritt', [{ stepId: 'other', optionId: 'pilot' }], '/payload/answers/0/stepId', 'known_option'],
    ['fremde Option', [{ stepId: 'audience', optionId: 'nobody' }], '/payload/answers/0/optionId', 'known_option'],
    [
      'Schritt doppelt',
      [
        { stepId: 'audience', optionId: 'all' },
        { stepId: 'audience', optionId: 'all' }
      ],
      '/payload/answers/1/stepId',
      'unique_ids'
    ],
    [
      'inaktiver Zweig',
      [
        { stepId: 'audience', optionId: 'all' },
        { stepId: 'feedback', optionId: 'inbox' },
        { stepId: 'duration', optionId: 'week' }
      ],
      '/payload/answers/2/stepId',
      'invalid_value'
    ],
    ['Pflichtfrage fehlt', [{ stepId: 'audience', optionId: 'all' }], '/payload/answers', 'required']
  ])('weist eine Antwort ab: %s', (_name, answers, path, rule) => {
    expect(submitResponse(open(), answer({ answers }), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})

describe('Kurztyp grilling: Entwurf im App-Rahmen', () => {
  it('nimmt lokale Schritte nur für eine Fragerunde an', () => {
    const step = { version: 1, grilling: { op: 'overview' } } as const
    expect(selectable(open(), step, T0)).toMatchObject({ block: 'grilling' })
    expect(selectable(open(), { version: 1, optionId: 'pilot' }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/optionId'
    })
  })

  it('merkt Zweige, Schritt, Übersprungenes und Übersicht über einen Neustart', () => {
    const draft = drafted({ op: 'choose', stepId: 'audience', optionId: 'pilot' }, { op: 'skip', stepId: 'audience' })
    expect(draftOfView(draftView('answers', draft), 'answers')).toEqual(draft)
  })

  it('sendet genau die gezeigten Antworten und zeigt sie danach als Werte je Schritt', () => {
    const interaction = open()
    const shown = roundOf(frame, finished.round ?? EMPTY_ROUND).answers
    const send = { action: 'send', version: 1, eventId: eid('klick-1'), answers: shown } as const
    const raw = ok(quickFrameSubmission(interaction, send, finished))
    expect(raw.submission).toMatchObject({ kind: 'answer', payload: quick.answer })
    const answered = ok(submitResponse(interaction, raw.submission, T0)).interaction
    expect(frameItemOf(answered)).toMatchObject({
      grilling: frame,
      sent: { kind: 'answer', values: { audience: 'pilot', feedback: 'Beides, je nach Schwere', duration: 'week' } }
    })
  })

  it('trägt die gesendeten Antworten mit Kommentar; ein eigener Text gleich einer Options-ID bleibt Text', () => {
    const own = drafted(
      { op: 'choose', stepId: 'audience', optionId: 'pilot' },
      { op: 'next', stepId: 'audience' },
      { op: 'own', stepId: 'feedback', text: 'inbox' },
      { op: 'next', stepId: 'feedback' },
      { op: 'choose', stepId: 'duration', optionId: 'week' },
      { op: 'comment', stepId: 'duration', text: 'Bei Bedarf verlängern' },
      { op: 'next', stepId: 'duration' }
    )
    const interaction = open()
    const shown = roundOf(frame, own.round ?? EMPTY_ROUND).answers
    const send = { action: 'send', version: 1, eventId: eid('klick-1'), answers: shown } as const
    const raw = ok(quickFrameSubmission(interaction, send, own))
    const answered = ok(submitResponse(interaction, raw.submission, T0)).interaction
    expect(frameItemOf(answered)?.sent?.answers).toEqual([
      { stepId: 'audience', optionId: 'pilot' },
      { stepId: 'feedback', text: 'inbox' },
      { stepId: 'duration', optionId: 'week', comment: 'Bei Bedarf verlängern' }
    ])
  })

  it('weist eine abweichende Vorschau und eine unvollständige Runde ab', () => {
    const interaction = open()
    const send = { action: 'send' as const, version: 1, eventId: eid('klick-1'), answers: [] }
    expect(quickFrameSubmission(interaction, send, finished)).toEqual({ reason: 'conflict', path: '/answers' })
    const partial = drafted({ op: 'choose', stepId: 'audience', optionId: 'pilot' }, { op: 'next', stepId: 'audience' })
    const shown = roundOf(frame, partial.round ?? EMPTY_ROUND).answers
    expect(quickFrameSubmission(interaction, { ...send, answers: shown }, partial)).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it('Ablehnen ergibt declined, ohne Antworten', () => {
    const raw = ok(quickFrameSubmission(open(), { action: 'decline', version: 1, eventId: eid('nein') }, finished))
    expect(raw.submission).toMatchObject({ kind: 'declined', payload: {} })
  })
})

describe('Kurztyp grilling: Rückfrage', () => {
  it('ergibt request mit nur der Schritt-ID; die Frage bleibt offen', () => {
    const interaction = open()
    const raw = ok(researchSubmission(interaction, { version: 1, eventId: eid('frage-1'), stepId: 'audience' }))
    expect(raw.submission).toEqual({
      eventId: 'frage-1',
      version: 1,
      kind: 'request',
      payload: { action: 'research', data: { stepId: 'audience' } }
    })
    const after = ok(submitResponse(interaction, raw.submission, T0)).interaction
    expect(after.state).toBe('pending')
  })

  it('weist einen fremden Schritt ab und gibt bei Wiederholung die gespeicherte Übermittlung', () => {
    const interaction = open()
    expect(researchSubmission(interaction, { version: 1, eventId: eid('f'), stepId: 'other' })).toEqual({
      reason: 'invalid_input',
      path: '/stepId'
    })
    const raw = ok(researchSubmission(interaction, { version: 1, eventId: eid('f'), stepId: 'feedback' }))
    const after = ok(submitResponse(interaction, raw.submission, T0)).interaction
    expect(researchSubmission(after, { version: 1, eventId: eid('f'), stepId: 'other' })).toEqual(raw)
  })
})

describe('Kurztyp grilling: Fehlerfälle in get_docs', () => {
  // Die Doku sagt nichts anderes als die Prüfung: Jeder Fall zum Inhalt hat einen abgewiesenen Fall der Fixture.
  it('nennt je Fall zum Inhalt Pfad und Regel einer echten Abweisung', () => {
    const content = (QUICK_ERRORS.grilling ?? []).filter((error) => error.path.startsWith('/content'))
    expect(content.length).toBeGreaterThan(0)
    for (const error of content) {
      const shape = new RegExp(`^${error.path.replaceAll('<i>', '\\d+')}$`)
      expect(quick.invalid.some((row) => shape.test(row.path) && row.rule === error.rule)).toBe(true)
    }
  })

  it('nennt die Fehlerfälle der Antwort, die die Prüfung meldet', () => {
    const payload = (QUICK_ERRORS.grilling ?? []).filter((error) => error.path.startsWith('/payload'))
    expect(payload.map((error) => error.rule)).toEqual([
      'unique_ids',
      'known_option',
      'known_option',
      'invalid_value',
      'required'
    ])
  })
})
