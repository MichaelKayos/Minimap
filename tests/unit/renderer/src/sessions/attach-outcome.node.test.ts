import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { PtyExit } from '@src/shared/terminal'
import {
  atBottom,
  attachFollowUp,
  exitFollowUp,
  exitReport,
  failureWithScreen,
  outputStep
} from '@src/renderer/src/sessions/attach-outcome'

it('folgt dem Ergebnis des Anhängens, solange das Terminal noch da ist', () => {
  expect(attachFollowUp('attached', false)).toBe('fit')
  expect(attachFollowUp('elsewhere', false)).toBe('leave')
  expect(attachFollowUp('failed', false)).toBe('fail')
})

it('räumt nach dem Abbau nur sein eigenes zugesagtes Anhängen auf', () => {
  expect(attachFollowUp('elsewhere', true)).toBe('nothing')
  expect(attachFollowUp('failed', true)).toBe('nothing')
  expect(attachFollowUp('attached', true)).toBe('detach')
})

it('beim Ende der Session: sauber heißt still, der Verlust der Verbindung ist keine Fehlermeldung, alles andere ein Fehler', () => {
  expect(exitFollowUp({ kind: 'exited', code: 0, beforeOutput: false, killed: false })).toBe('quiet')
  expect(exitFollowUp({ kind: 'host-lost' })).toBe('connection-lost')
  expect(exitFollowUp({ kind: 'exited', code: 255, beforeOutput: false, killed: false })).toBe('failed')
  expect(exitFollowUp({ kind: 'start-timeout' })).toBe('failed')
})

it('wartet der abgestürzte Helfer auf „Neu verbinden“, ist das ein eigener Schritt, kein Verlust der Verbindung', () => {
  expect(exitFollowUp({ kind: 'host-lost', restartBlocked: true })).toBe('restart-blocked')
})

it('nennt vor dem ersten Bild die Zeilen des Bildschirms ohne Platzhalter und dann die Meldung (T8)', () => {
  expect(failureWithScreen(['Attaching…', 'Fehler: kein Login'], 'Beendet mit 1')).toBe(
    'Fehler: kein Login\nBeendet mit 1'
  )
  expect(failureWithScreen([], 'Beendet mit 1')).toBe('Beendet mit 1')
})

it('die erste Ausgabe beendet den Aufbau, nach dem Ende zählt keine mehr', () => {
  expect(['starting', 'running', 'ended'].map((state) => outputStep(state as never))).toEqual([
    'first',
    'draw',
    'ignore'
  ])
})

it('schreibt Meldungen ganz unten in eine neue Zeile', () => {
  expect(atBottom('Beendet')).toBe('\x1b[0m\x1b[999;1H\r\nBeendet')
})

describe('exitReport: Hinweis und Meldung zum Ende in der Sprache der App', () => {
  const exited = { kind: 'exited', code: 0, beforeOutput: false, killed: false } as const

  it.each([
    ['de', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Öffnen nicht möglich: Error: EINVAL\r\n'],
    ['de', { kind: 'start-timeout' }, 'Zeitlimit beim Verbinden des Terminals überschritten.\r\n'],
    ['de', { kind: 'host-lost' }, '\r\nDie Terminalverbindung ist abgebrochen.\r\n'],
    ['de', { ...exited, code: 1, beforeOutput: true }, 'Das Terminal konnte nicht gestartet werden (Code 1).\r\n'],
    ['en', { kind: 'open-failed', error: 'Error: EINVAL' }, 'Could not open: Error: EINVAL\r\n'],
    ['en', { kind: 'start-timeout' }, 'Connecting the terminal took too long.\r\n'],
    ['en', { kind: 'host-lost' }, '\r\nThe terminal connection was lost.\r\n'],
    ['en', { ...exited, code: 1, beforeOutput: true }, 'The terminal could not be started (code 1).\r\n']
  ] as const)('Hinweis im Terminal (%s: %o)', (language, exit: PtyExit, notice) => {
    expect(exitReport(exit, messagesFor(language))).toMatchObject({ notice })
  })

  it('ein gewöhnliches Ende ist still', () => {
    expect(exitReport(exited, messagesFor('de'))).toEqual({ step: 'quiet', notice: undefined })
  })

  it('der Verlust der Verbindung und ein Ende mit Fehler bringen ihre Meldung mit', () => {
    const texts = messagesFor('de').environment.terminal
    expect(exitReport({ kind: 'host-lost' }, messagesFor('de'))).toMatchObject({
      step: 'connection-lost',
      message: texts.connectionLost
    })
    expect(exitReport({ ...exited, code: 3 }, messagesFor('de'))).toMatchObject({
      step: 'failed',
      message: texts.attachEnded(3)
    })
  })

  it('wartet der Helfer auf „Neu verbinden“, gibt es weder Hinweis noch Meldung', () => {
    expect(exitReport({ kind: 'host-lost', restartBlocked: true }, messagesFor('de'))).toEqual({
      step: 'restart-blocked'
    })
  })
})
