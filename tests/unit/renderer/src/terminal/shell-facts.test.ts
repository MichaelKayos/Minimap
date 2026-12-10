import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { PtyExit } from '@src/shared/terminal'
import {
  folderName,
  shellEndOf,
  shellIdPrefix,
  shellStateWord,
  type ShellEnd
} from '@src/renderer/src/terminal/shell-facts'

describe('Was eine Shell von sich sagt (terminal/42)', () => {
  it('nennt den Ordner ohne Pfad, unter Windows wie unter Unix', () => {
    expect(folderName('C:\\arbeit\\projekt')).toBe('projekt')
    expect(folderName('/Users/luis/projekt/')).toBe('projekt')
    expect(folderName(undefined)).toBe('')
  })

  it('zeigt den Zustand als Wort, auf Deutsch und Englisch', () => {
    expect(shellStateWord({ state: 'open' }, de.environment.shell)).toBe('offen')
    expect(shellStateWord({ state: 'open' }, en.environment.shell)).toBe('open')
    expect(shellStateWord({ state: 'ended' }, de.environment.shell)).toBe('beendet')
  })
})

describe('Wie eine Shell endete (terminal/43, Entscheidung 8 und 10)', () => {
  const exited = (fields: Partial<Extract<PtyExit, { kind: 'exited' }>>): PtyExit => ({
    kind: 'exited',
    code: 0,
    beforeOutput: false,
    killed: false,
    ...fields
  })

  it.each([
    ['`exit` mit Code 0: keine Kachel mehr', exited({}), undefined],
    ['ein anderer Code', exited({ code: 2 }), { kind: 'code', code: 2 }],
    ['ein Signal (node-pty meldet dabei Code 0)', exited({ signal: 9 }), { kind: 'signal', signal: 9 }],
    [
      'von der App beendet, auch nach SIGHUP nicht „Signal 1“',
      exited({ code: 129, signal: 1, killed: true }),
      { kind: 'stopped' }
    ],
    ['von der App beendet mit Code 0', exited({ killed: true }), { kind: 'stopped' }],
    [
      'vor der ersten Ausgabe mit Code ungleich 0: der Start scheiterte',
      exited({ code: 1, beforeOutput: true }),
      { kind: 'start-failed' }
    ],
    ['vor der ersten Ausgabe mit Code 0: wie `exit`', exited({ beforeOutput: true }), undefined],
    ['die PTY ließ sich nicht anlegen', { kind: 'open-failed', error: 'ENOENT' }, { kind: 'start-failed' }],
    ['das Terminal stand nicht in der Zeit', { kind: 'start-timeout' }, { kind: 'start-failed' }],
    ['der Helfer ist weg', { kind: 'host-lost' }, { kind: 'lost' }]
  ] as const)('%s', (_note, exit, end) => {
    expect(shellEndOf(exit as PtyExit)).toEqual(end)
  })

  it('der Zustand als Wort: mit Code oder Signal nur bei einem echten Ende, sonst ohne Code', () => {
    const word = (end: ShellEnd): string => shellStateWord({ state: 'ended', end }, de.environment.shell)
    expect(word({ kind: 'code', code: 2 })).toBe('beendet (Code 2)')
    expect(word({ kind: 'signal', signal: 9 })).toBe('beendet (Signal 9)')
    expect(word({ kind: 'stopped' })).toBe('von Minimap beendet')
    expect(word({ kind: 'lost' })).toBe('Verbindung verloren')
    expect(word({ kind: 'start-failed' })).toBe('Start gescheitert')
    const english = (end: ShellEnd): string => shellStateWord({ state: 'ended', end }, en.environment.shell)
    expect(english({ kind: 'code', code: 2 })).toBe('exited (code 2)')
    expect(english({ kind: 'signal', signal: 9 })).toBe('exited (signal 9)')
    expect(english({ kind: 'stopped' })).toBe('ended by Minimap')
    expect(english({ kind: 'lost' })).toBe('connection lost')
    expect(english({ kind: 'start-failed' })).toBe('failed to start')
  })
})

describe('Vorsatz der Nummern einer Seite (terminal/48)', () => {
  it('die erste Seite des Fensters zählt ohne, auch ohne Eintrag der Navigation', () => {
    expect(shellIdPrefix([{ type: 'navigate' }], 1_700_000_000_000)).toBe('')
    expect(shellIdPrefix([], 1_700_000_000_000)).toBe('')
  })

  it('eine neu geladene Seite setzt ihren Startzeitpunkt davor, jede einen anderen', () => {
    const first = shellIdPrefix([{ type: 'reload' }], 1_700_000_000_000)
    const second = shellIdPrefix([{ type: 'reload' }], 1_700_000_005_000)
    expect(first).toMatch(/^[0-9a-z]+-$/)
    expect(second).not.toBe(first)
  })
})
