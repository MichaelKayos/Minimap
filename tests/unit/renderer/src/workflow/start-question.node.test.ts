import { entryPath } from '@src/shared/brands'
import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import { questionId, questionSession } from '@src/renderer/src/workflow/start-question'
import { sid } from '@tests/fakes/session-id'

describe('questionId', () => {
  const tickets = [
    { path: entryPath('a/01.md'), number: '01' },
    { path: entryPath('a/02.md'), number: '02' }
  ]

  it('nennt das Ticket mit seiner Nummer', () => {
    expect(questionId(tickets, 'a/02.md')).toBe('#02')
  })

  it('nennt den Pfad, solange das Ticket unbekannt ist', () => {
    expect(questionId(tickets, 'a/09.md')).toBe('a/09.md')
    expect(questionId(undefined, 'a/09.md')).toBe('a/09.md')
  })
})

describe('questionSession', () => {
  it('findet die Session nach ID', () => {
    const sessions = [session({ id: 'x' }), session({ id: 'y' })]
    expect(questionSession(sessions, sid('y'))).toBe(sessions[1])
  })

  it('liefert nichts, wenn sie fehlt oder die Liste noch nicht gelesen ist', () => {
    expect(questionSession([session({ id: 'x' })], sid('z'))).toBeUndefined()
    expect(questionSession(undefined, sid('x'))).toBeUndefined()
  })
})
