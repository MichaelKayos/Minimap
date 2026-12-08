import { describe, expect, it } from 'vitest'
import { messagesFor } from '../../../src/shared/i18n'
import { terminalNotice } from '../../../src/shared/terminal-notice'

const exited = { kind: 'exited', code: 0, beforeOutput: false, killed: false } as const

describe('Hinweis zum Ende eines Terminals', () => {
  // Dieselben Texte, die vorher der Windows-Helfer in die Ausgabe schob.
  it.each([
    ['de', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Öffnen nicht möglich: Error: EINVAL\r\n'],
    ['de', { kind: 'start-timeout' }, 'Zeitlimit beim Verbinden des Terminals überschritten.\r\n'],
    ['de', { kind: 'host-lost' }, '\r\nDie Terminalverbindung ist abgebrochen.\r\n'],
    ['de', { ...exited, code: -1, beforeOutput: true }, 'Das Terminal konnte nicht gestartet werden (Code -1).\r\n'],
    ['en', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Could not open: Error: EINVAL\r\n'],
    ['en', { kind: 'start-timeout' }, 'Connecting the terminal took too long.\r\n'],
    ['en', { kind: 'host-lost' }, '\r\nThe terminal connection was lost.\r\n'],
    ['en', { ...exited, code: 1, beforeOutput: true }, 'The terminal could not be started (code 1).\r\n']
  ] as const)('%s: %o', (language, exit, text) => {
    expect(terminalNotice(exit, messagesFor(language).failures.terminal)).toBe(text)
  })

  it('ein gewöhnliches Ende, eines nach Ausgabe, mit Code 0 oder von der App beendet, hat keinen Hinweis', () => {
    expect(terminalNotice(exited)).toBeUndefined()
    expect(terminalNotice({ ...exited, code: 1 })).toBeUndefined()
    expect(terminalNotice({ ...exited, beforeOutput: true })).toBeUndefined()
    expect(terminalNotice({ ...exited, code: 1, beforeOutput: true, killed: true })).toBeUndefined()
  })

  it('nimmt ohne Angabe die Sprache des Prozesses', () => {
    expect(terminalNotice({ kind: 'host-lost' })).toBe('\r\nDie Terminalverbindung ist abgebrochen.\r\n')
  })
})
