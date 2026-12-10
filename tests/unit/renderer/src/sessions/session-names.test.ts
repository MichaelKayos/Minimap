import { expect, it } from 'vitest'
import { titleOf } from '../../../../../src/renderer/src/sessions/status'

it('nennt eine unbenannte Session nach ihrer ersten Nachricht (Feinschliff 10)', () => {
  const untitled = {
    title: undefined,
    lastMessage: undefined,
    recentMessages: ['Bitte prüfe die Tabelle der Befunde noch einmal genau']
  }
  expect(titleOf(untitled)).toBe('Unbenannte Session: Bitte prüfe die Tabelle der Befunde …')
  expect(titleOf({ title: undefined, lastMessage: undefined, recentMessages: [] })).toBe('Unbenannte Session')
})
