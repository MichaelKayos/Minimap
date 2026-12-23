/**
 * Das Modell der Gespräche der Prüfung (erweiterungen/27, Kriterium 3): Es liest die gespeicherten Stände von heute
 * (Rückgabe mit Chat, Übergabe mit Verweis, verknüpfte Chats) und lässt dabei kein Feld fallen.
 */
import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import rueckgabe from '@fixtures/workflow/review-thread/rueckgabe-chat-alt.json'
import uebergabe from '@fixtures/workflow/review-thread/uebergabe-verweis.json'
import verweis from '@fixtures/workflow/review-thread/verweise-alt.json'
import { returnSnapshot } from '@src/shared/workflow/return-history'
import { handoff } from '@src/shared/workflow/review-handoff'
import {
  REVIEW_OWNER,
  linkedThread,
  openQuestions,
  projectReviewThread,
  reviewLink,
  reviewMessage
} from '@src/shared/workflow/review-thread'
import type { ReviewNotes } from '@src/shared/workflow/review-notes'
import { message, uid } from '@tests/fakes/review-threads'

const chat = returnSnapshot.entries.chat

describe('gespeicherte Stände', () => {
  it('liest den Chat einer Rückgabe von heute, und die Ausgabe ist gleich der Eingabe', () => {
    const parsed = v.safeParse(chat, rueckgabe)
    expect(parsed.success).toBe(true)
    expect(parsed.output).toEqual(rueckgabe)
  })

  it('liest den Verweis einer Übergabe unverändert', () => {
    expect(v.parse(handoff, uebergabe)).toEqual(uebergabe)
  })

  it('liest einen gespeicherten Verweis auf einen Chat; `last` gehört der Inbox und fällt aus dem Modell', () => {
    const { last, ...link } = verweis
    expect(last).toBeTruthy()
    expect(v.parse(reviewLink, verweis)).toEqual(link)
  })

  it('verwirft ungültige Teile: Nachricht ohne Empfänger, fremde ID, leerer Text', () => {
    const [first] = rueckgabe.messages
    expect(v.is(reviewMessage, first)).toBe(true)
    expect(v.is(reviewMessage, { ...first, to: [] })).toBe(false)
    expect(v.is(reviewMessage, { ...first, id: 'keine-uuid' })).toBe(false)
    expect(v.is(reviewMessage, { ...first, body: '  ' })).toBe(false)
    expect(v.is(chat, { ...rueckgabe, chatId: 'x' })).toBe(false)
    expect(v.is(reviewLink, { ...verweis, threadId: 'x' })).toBe(false)
  })
})

describe('offene Fragen', () => {
  const question = message(1, { from: 'agent:tester', to: [REVIEW_OWNER] })
  const reply = (patch: Parameters<typeof message>[1]) =>
    message(2, { replyTo: uid(1), correlationId: uid(1), to: ['agent:tester'], ...patch })

  it('eine Frage an den Prüfer bleibt offen, bis er verknüpft antwortet', () => {
    expect(openQuestions([question])).toEqual([question])
    expect(openQuestions([question, reply({ kind: 'response' })])).toEqual([])
    expect(openQuestions([question, reply({ kind: 'response', correlationId: uid(9) })])).toEqual([question])
  })

  it('Weiterleiten und Verwerfen schließen die Frage, andere Antworten nicht', () => {
    expect(openQuestions([question, reply({ kind: 'question', questionAction: 'forward' })])).toEqual([])
    expect(openQuestions([question, reply({ kind: 'status', questionAction: 'dismiss' })])).toEqual([])
    expect(openQuestions([question, reply({ kind: 'status' })])).toEqual([question])
  })

  it('je Empfänger: Fragen des Prüfers an einen Agenten', () => {
    const asked = message(3, { to: ['agent:tester'] })
    expect(openQuestions([asked], 'agent:tester')).toEqual([asked])
    const answered = message(4, {
      from: 'agent:tester',
      to: [REVIEW_OWNER],
      kind: 'response',
      replyTo: uid(3),
      correlationId: uid(3)
    })
    expect(openQuestions([asked, answered], 'agent:tester')).toEqual([])
  })
})

describe('Gespräch eines Tickets', () => {
  const path = '.scratch/a/issues/01-test.md'
  const note = {
    id: uid(3),
    version: 1,
    kind: 'note',
    anchor: { kind: 'ticket' },
    text: 'Bitte korrigieren',
    revision: 'committed:abc',
    status: 'open'
  } as const
  const journal: ReviewNotes['journal'] = [{ key: uid(3) + ':1', note, at: 1 }]

  it('projectReviewThread nimmt die erste Fassung als Verweis; ohne Journal kein Gespräch', () => {
    expect(projectReviewThread(uid(1), path, [])).toBeUndefined()
    expect(projectReviewThread(uid(1), path, journal)).toEqual({
      reference: { environment: uid(1), ticket: path, threadId: uid(3) },
      events: [{ ...journal[0], kind: 'review' }]
    })
  })

  it('linkedThread: die Verknüpfung bestimmt Verweis, Chat und offene Frage', () => {
    const source = projectReviewThread(uid(1), path, journal)
    expect(linkedThread(uid(1), path, source, undefined)).toBe(source)
    expect(linkedThread(uid(1), path, undefined, { threadId: uid(5), chatId: uid(900) })).toEqual({
      reference: { environment: uid(1), ticket: path, threadId: uid(5) },
      events: [],
      chatId: uid(900),
      pending: undefined
    })
    expect(linkedThread(uid(1), path, source, { threadId: uid(3) })?.events).toHaveLength(1)
  })
})
