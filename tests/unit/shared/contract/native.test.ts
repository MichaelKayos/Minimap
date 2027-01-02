import * as v from 'valibot'
import { expect, it } from 'vitest'
import { sessions } from '@src/shared/contract/sessions'
import { native } from '@src/shared/contract/native'

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const terminal = { id: 'legacy', cwd: '/repo', lastActivity: 0, archived: false }

it('liest alte Terminal-Einträge unverändert und verlangt die UUID nur für native Sessions', () => {
  const list = (session: object) => v.safeParse(sessions.list.output, { revision: 0, sessions: [session] })
  expect(list(terminal).output).toMatchObject({ sessions: [terminal] })
  expect(list({ ...terminal, kind: 'native' }).success).toBe(false)
  expect(list({ ...terminal, kind: 'native', id: sessionId }).output).toMatchObject({ sessions: [{ kind: 'native' }] })
})

it('lässt nur den Hauptprozess Ordner und Laufkennung bestimmen', () => {
  const draft = {
    sessionId,
    commandId: 'cmd',
    prompt: 'hello',
    options: { model: 'm', effort: 'low', profile: 'read-only' },
    references: []
  }
  expect(v.is(native.start.input, draft)).toBe(true)
  for (const extra of [
    { cwd: '/other' },
    { runId: 'other' },
    { token: 'secret' },
    { options: { ...draft.options, cwd: '/other' } },
    { prompt: '' }
  ]) {
    expect(v.is(native.start.input, { ...draft, ...extra })).toBe(false)
  }
})
it('nennt, ob ein Abo gilt, und verwirft Zugangsdaten', () => {
  const connection = { state: 'ready', subscription: true, accountId: 'account' }
  expect(v.is(native.connection.output, connection)).toBe(true)
  expect(v.is(native.connection.output, { ...connection, subscription: false })).toBe(true)
  expect(v.is(native.connection.output, { ...connection, subscription: undefined })).toBe(false)
  expect(v.is(native.connection.output, { ...connection, token: 'secret' })).toBe(false)
})
it('verwirft Lücken, Duplikate und unbekannte Fehlergründe beim Nachladen', () => {
  const first = { sessionId, runId: 'run', sequence: 2, kind: 'text-delta', text: 'hello' }
  const accepted = (sequence: number) =>
    v.is(native.replay.output, { value: { events: [first, { ...first, sequence }] } })
  expect(accepted(3)).toBe(true)
  expect(accepted(2)).toBe(false)
  expect(accepted(4)).toBe(false)
  expect(v.is(native.replay.output, { reason: 'storage' })).toBe(true)
  expect(v.is(native.replay.output, { reason: 'unbekannt' })).toBe(false)
})

it('unterscheidet nur beim Fortsetzen die Registerdatei von anderen Speicherfehlern', () => {
  const failure = { reason: 'storage', register: true }
  expect(v.is(native.resume.output, failure)).toBe(true)
  expect(v.is(native.resume.output, { reason: 'storage' })).toBe(true)
  expect(v.is(native.resume.output, { reason: 'missing', register: true })).toBe(false)
  expect(v.is(native.start.output, failure)).toBe(false)
})
