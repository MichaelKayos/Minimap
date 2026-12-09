import { expect, it } from 'vitest'
import { attachFollowUp, exitFollowUp } from '../../../../src/renderer/src/attach-outcome'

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
  expect(exitFollowUp(0, 255)).toBe('quiet')
  expect(exitFollowUp(255, 255)).toBe('connection-lost')
  expect(exitFollowUp(1, 255)).toBe('failed')
})
