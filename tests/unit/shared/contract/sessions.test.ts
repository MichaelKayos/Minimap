import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { sessions } from '@src/shared/contract/sessions'
import { terminal } from '@src/shared/contract/terminal'
import { native } from '@src/shared/contract/native'
import { sessionIdFrom } from '@src/shared/brands'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Vertrag Sessions', () => {
  it('erhält ältere Verweise, akzeptiert eine direkte Terminal-ID aber nicht zum Anhängen oder Fortsetzen', () => {
    const id = 'agent-555b2a25-1a71-4b13-83e4-4d40e5463299'
    expect(sessionIdFrom(id)).toBe(id)
    expect(accepts(sessions.resume.input, id)).toBe(false)
    expect(accepts(native.resume.input, id)).toBe(false)
    expect(accepts(terminal.attach.input, { sessionId: id, size: { cols: 80, rows: 24 } })).toBe(false)
    expect(accepts(sessions.history.input, id)).toBe(true)
  })
  it('nennt an einer Session ihr weiteres Konto und an der Liste die nicht gelesenen (mehrere-konten/03)', () => {
    const account = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'
    const row = { id: '669c6743-0c0ffee0-0000-4000-8000-000000000001', providerId: 'claude', account, cwd: '/repo' }
    const list = { revision: 1, sessions: [{ ...row, lastActivity: 1, archived: false }], unreadAccounts: [account] }
    expect(v.parse(sessions.list.output, list)).toEqual(list)
    expect(accepts(sessions.resume.input, row.id)).toBe(true)
    expect(accepts(sessions.list.output, { ...list, unreadAccounts: [''] })).toBe(false)
  })
  it('lässt das Ziel eines Werkzeugs durch und nimmt Verläufe ohne Ziel (remote-control/05)', () => {
    const tool = { kind: 'tool', name: 'Read', subagent: false }
    const history = [tool, { ...tool, target: 'src/a.ts' }]
    expect(v.parse(sessions.history.output, history)).toEqual(history)
  })
  it('lässt eine offene Frage an ihrem Aufruf durch (remote-control/06)', () => {
    const question = {
      question: 'Wann?',
      options: [{ label: 'Nachts', description: 'Wenig Last' }, { label: 'Sofort' }]
    }
    const history = [{ kind: 'tool', name: 'AskUserQuestion', subagent: false, questions: [question] }]
    expect(v.parse(sessions.history.output, history)).toEqual(history)
  })
  it('verlangt eine Session-ID', () => {
    expect(accepts(sessions.history.input, 'abc')).toBe(true)
    expect(accepts(sessions.history.input, '')).toBe(false)
    expect(accepts(sessions.resume.input, 42)).toBe(false)
  })

  it('verlangt zum Beenden Titel und eine ganze Zahl als Anfrage-Nummer', () => {
    expect(accepts(sessions.stop.input, { sessionId: 'abc', title: 'T', requestId: 3 })).toBe(true)
    expect(accepts(sessions.stop.input, { sessionId: 'abc', requestId: 3 })).toBe(false)
    expect(accepts(sessions.stop.input, { sessionId: 'abc', title: 'T', requestId: 1.5 })).toBe(false)
    expect(accepts(sessions.answerStop.input, { requestId: 3, confirmed: 'ja' })).toBe(false)
  })

  it('nimmt nur bekannte Aktionen ins Menü', () => {
    const entry = { action: 'session-stop', label: 'Beenden …', enabled: true }
    expect(accepts(sessions.showMenu.input, { sessionId: 'abc', entries: [entry] })).toBe(true)
    expect(accepts(sessions.showMenu.input, { sessionId: 'abc', entries: [{ ...entry, action: 'delete' }] })).toBe(
      false
    )
  })
})
