import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import {
  failedCount,
  isEnabled,
  isSwitchable,
  ofOrigin,
  stateWord,
  type ExtensionEntry,
  type ExtensionState
} from '@src/renderer/src/extensions/extension-view'

afterEach(() => setLanguage('de'))

const states: ExtensionState[] = [
  { kind: 'on' },
  { kind: 'off' },
  { kind: 'fixed' },
  { kind: 'needs', dependency: 'Inbox' },
  { kind: 'failed', reason: 'crashed' },
  { kind: 'failed', reason: 'load-failed' },
  { kind: 'failed', reason: 'incompatible-version' },
  { kind: 'untrusted' },
  { kind: 'safe-mode' }
]

const entry = (id: string, state: ExtensionState, origin: ExtensionEntry['origin'] = 'core'): ExtensionEntry => ({
  id,
  name: { en: id },
  origin,
  state,
  parts: 'main'
})

describe('Liste der Erweiterungen: reine Logik (erweiterungen/06, 07)', () => {
  it('der Status als Wort aus dem Katalog, Deutsch und Englisch', () => {
    setLanguage('de')
    expect(states.map(stateWord)).toEqual([
      'an',
      'aus',
      'an',
      'braucht „Inbox“',
      'fehlgeschlagen · abgestürzt',
      'fehlgeschlagen · lädt nicht',
      'fehlgeschlagen · zu neu für diese Version',
      'nicht vertraut',
      'aus'
    ])
    setLanguage('en')
    expect(states.map(stateWord)).toEqual([
      'on',
      'off',
      'on',
      'needs “Inbox”',
      'failed · crashed',
      'failed · does not load',
      'failed · too new for this version',
      'not trusted',
      'off'
    ])
  })

  it('Schalter: nicht für feste, nicht vertraute und im abgesicherten Start; „braucht X“ steht eingeschaltet', () => {
    expect(states.filter(isSwitchable).map(({ kind }) => kind)).toEqual([
      'on',
      'off',
      'needs',
      'failed',
      'failed',
      'failed'
    ])
    expect(isEnabled({ kind: 'needs', dependency: 'x' })).toBe(true)
    expect(isEnabled({ kind: 'off' })).toBe(false)
  })

  it('je Ort: schaltbare vor festen, dann nach Kennung; die Summe der Fehlschläge zählt alle Orte', () => {
    const entries = [
      entry('b', { kind: 'on' }),
      entry('fest', { kind: 'fixed' }),
      entry('a', { kind: 'failed', reason: 'crashed' }),
      entry('nutzer', { kind: 'failed', reason: 'load-failed' }, 'user')
    ]
    expect(ofOrigin(entries, 'core').map(({ id }) => id)).toEqual(['a', 'b', 'fest'])
    expect(failedCount(entries)).toBe(2)
  })
})
