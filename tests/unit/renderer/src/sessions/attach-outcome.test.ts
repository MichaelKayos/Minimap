import { expect, it } from 'vitest'
import { attachFollowUp, exitFollowUp, orphanedAttach } from '../../../../../src/renderer/src/sessions/attach-outcome'

it('folgt dem Ergebnis des Anhängens, solange das Terminal noch da ist', () => {
  expect(attachFollowUp('attached', false)).toBe('fit')
  expect(attachFollowUp('elsewhere', false)).toBe('leave')
  expect(attachFollowUp('failed', false)).toBe('fail')
})

it('tut nach dem Abbau nichts mehr: kein Wechsel ins andere Fenster, kein Fehler für den neuen Versuch (Nachlauf 02)', () => {
  expect(attachFollowUp('elsewhere', true)).toBe('nothing')
  expect(attachFollowUp('failed', true)).toBe('nothing')
  expect(attachFollowUp('attached', true)).toBe('nothing')
})

it('beim Ende der Session: sauber heißt still, der Verlust der Verbindung ist keine Fehlermeldung, alles andere ein Fehler', () => {
  expect(exitFollowUp({ kind: 'exited', code: 0, beforeOutput: false, killed: false })).toBe('quiet')
  expect(exitFollowUp({ kind: 'host-lost' })).toBe('connection-lost')
  expect(exitFollowUp({ kind: 'exited', code: 255, beforeOutput: false, killed: false })).toBe('failed')
  expect(exitFollowUp({ kind: 'start-timeout' })).toBe('failed')
})

it('beendet ein zugesagtes attach nur, wenn das Terminal weg und kein neues der Session offen ist (terminal/28)', () => {
  expect(orphanedAttach(true, true, false)).toBe(true)
  expect(orphanedAttach(true, true, true)).toBe(false)
  expect(orphanedAttach(true, false, false)).toBe(false)
  expect(orphanedAttach(false, true, false)).toBe(false)
})
