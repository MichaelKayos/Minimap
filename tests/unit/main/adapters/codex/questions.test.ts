/** Rückfragen von Codex mit Auswahl und eigenem Text (remote-control/21). */
import { expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { codexQuestions } from '@src/main/adapters/codex/questions'
import { providerAnswer } from '@src/shared/sessions/native-provider'

const SESSION = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
const format = {
  id: 'format',
  header: 'Format',
  question: 'Welches Format?',
  isOther: true,
  isSecret: false,
  options: [
    { label: 'CSV (Empfohlen)', description: 'Öffnet jede Tabelle' },
    { label: 'JSON', description: '' }
  ]
}
const name = {
  id: 'name',
  header: 'Name',
  question: 'Wie heißt die Datei?',
  isOther: true,
  isSecret: false,
  options: null
}

function setup() {
  const send = vi.fn(() => true)
  const reject = vi.fn()
  const events: Record<string, unknown>[] = []
  const questions = codexQuestions({ send, reject }, (event) => events.push(event as never))
  const ask = (list: object[], id = 7) =>
    questions.request({ id, method: 'item/tool/requestUserInput', params: { itemId: 'item', questions: list } })
  /** Antwortet auf die Frage, die zuletzt gestellt wurde. */
  function reply(part: object) {
    const { request } = events.findLast(({ kind }) => kind === 'requested') as never as { request: object }
    const { actionId, requestId, subject } = request as Record<string, string>
    return questions.answer(
      v.parse(providerAnswer, { sessionId: SESSION, runId: 'r', actionId, requestId, subject, ...part })
    )
  }
  return { send, reject, events, questions, ask, reply }
}

it('zeigt Antworten zur Wahl und schickt Auswahl und Text zusammen zurück', () => {
  const { ask, events, reply, send, questions } = setup()
  expect(ask([format])).toBe(true)
  expect(events).toEqual([
    {
      kind: 'requested',
      request: {
        kind: 'question',
        actionId: 'item',
        requestId: '7',
        subject: 'Welches Format?\nCSV (Empfohlen) — Öffnet jede Tabelle',
        choices: ['CSV (Empfohlen)', 'JSON']
      }
    }
  ])
  expect(questions.waiting()).toBe(true)
  const text = 'JSON\n\nEine Zeile je Buchung'
  expect(reply({ decision: 'reply', text })).toEqual({ value: true })
  expect(send).toHaveBeenCalledExactlyOnceWith({ id: 7, result: { answers: { format: { answers: [text] } } } })
  expect(reply({ decision: 'reply', text })).toEqual({ reason: 'wrong-request' })
  questions.resolve(7)
  expect(events.at(-1)).toEqual({ kind: 'resolved', actionId: 'item', requestId: '7', decision: 'reply' })
  expect(questions.waiting()).toBe(false)
})

it('stellt mehrere Fragen nacheinander und antwortet einmal', () => {
  const { ask, events, reply, send } = setup()
  ask([format, name])
  expect(reply({ decision: 'reply', text: 'JSON' })).toEqual({ value: true })
  expect(send).not.toHaveBeenCalled()
  expect(events.slice(1)).toMatchObject([
    { kind: 'resolved', requestId: '7', decision: 'reply' },
    { kind: 'requested', request: { requestId: '7:1', subject: 'Wie heißt die Datei?' } }
  ])
  expect(reply({ decision: 'reply', text: '  ' })).toEqual({ reason: 'invalid-input' })
  reply({ decision: 'reply', text: 'buchungen.json' })
  expect(send).toHaveBeenCalledExactlyOnceWith({
    id: 7,
    result: { answers: { format: { answers: ['JSON'] }, name: { answers: ['buchungen.json'] } } }
  })
})

it('schickt nach „Ablehnen“ keine Antwort und lässt sich nicht freigeben', () => {
  const { ask, reply, send } = setup()
  ask([format])
  expect(reply({ decision: 'approve' })).toEqual({ reason: 'unsupported' })
  expect(reply({ decision: 'deny' })).toEqual({ value: true })
  expect(send).toHaveBeenCalledExactlyOnceWith({ id: 7, result: { answers: {} } })
})

it('nimmt geheime und unlesbare Fragen nicht an und überlässt anderes den Freigaben', () => {
  const { ask, reject, events, questions } = setup()
  ask([{ ...format, isSecret: true }])
  ask([], 8)
  ask([{ ...format, options: [{ label: 'A' }, { label: 'A' }] }], 9)
  expect(reject.mock.calls).toEqual([[7], [8], [9]])
  expect(events.every(({ kind }) => kind === 'unknown-message')).toBe(true)
  expect(questions.request({ id: 1, method: 'item/fileChange/requestApproval', params: {} })).toBe(false)
})
