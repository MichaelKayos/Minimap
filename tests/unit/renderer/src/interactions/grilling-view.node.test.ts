// Ticket 15: Wörter der Fragerunde im Rahmen. Vorschau nur aus aktiven, bestätigten Antworten mit Kommentar,
// nach dem Senden aus den Werten je Schritt; Zurück, Sendebereitschaft und technische Daten.
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { answersOfValues, previousUnit, roundViewOf } from '@src/renderer/src/interactions/grilling-view'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { applyGrillingOp, EMPTY_ROUND, roundOf, type GrillingOp } from '@src/shared/interactions/quick/grilling-round'
import { grillingFrameSchema } from '@src/shared/interactions/quick/grilling-steps'
import { sid } from '@tests/fakes/session-id'

const grilling = v.parse(grillingFrameSchema, quick.example.content)
const item = (...ops: GrillingOp[]): FrameItem => ({
  interactionId: 'i15',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'grilling',
  question: { id: 'answers', options: [] },
  grilling,
  round: ops.reduce((draft, op) => applyGrillingOp(grilling, draft, op) ?? draft, EMPTY_ROUND)
})

const done: GrillingOp[] = [
  { op: 'choose', stepId: 'audience', optionId: 'pilot' },
  { op: 'next', stepId: 'audience' },
  { op: 'own', stepId: 'feedback', text: 'Beides' },
  { op: 'next', stepId: 'feedback' },
  { op: 'choose', stepId: 'duration', optionId: 'week' },
  { op: 'comment', stepId: 'duration', text: 'Verlängern' },
  { op: 'next', stepId: 'duration' }
]

describe('Fragerunde: Vorschau und Senden', () => {
  it('zeigt ohne bestätigte Antwort keine Auswahl und sendet nichts', () => {
    expect(previewOf(item({ op: 'choose', stepId: 'audience', optionId: 'pilot' }), de)).toEqual({
      test: 'draft',
      text: 'Keine Auswahl'
    })
    expect(hasDraft(item())).toBe(false)
    expect(technicalOf(item())).toBeUndefined()
  })

  it('zeigt die bestätigten Antworten mit eigener Antwort und Kommentar', () => {
    expect(previewOf(item(...done), de).text).toBe(
      'Zielgruppe: Pilotteam · Rückmeldungen: Eigene Antwort: Beides · Pilotdauer: Eine Woche (Kommentar: Verlängern)'
    )
    expect(hasDraft(item(...done))).toBe(true)
    expect(JSON.parse(technicalOf(item(...done)) ?? '{}')).toMatchObject({
      kind: 'answer',
      payload: { answers: roundOf(grilling, item(...done).round ?? EMPTY_ROUND).answers }
    })
  })

  it('liest gesendete Werte je Schritt als Option oder eigenen Text zurück', () => {
    expect(answersOfValues(grilling, { audience: 'all', feedback: 'Telefon' })).toEqual([
      { stepId: 'audience', optionId: 'all' },
      { stepId: 'feedback', text: 'Telefon' }
    ])
  })

  it('kennt die Einheit vor der gezeigten', () => {
    const view = roundViewOf(item(...done.slice(0, 2)))
    expect(view && previousUnit(view.round)).toEqual(['audience'])
    expect(previousUnit(roundOf(grilling, EMPTY_ROUND))).toBeUndefined()
  })
})
