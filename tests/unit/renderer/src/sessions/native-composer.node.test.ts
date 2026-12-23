import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { NativeSnapshot } from '@src/shared/sessions/native-session'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { NativeDraft } from '@src/shared/contract/native'
import {
  composerKey,
  composerSettings,
  composerTexts,
  offersInteractions
} from '@src/renderer/src/sessions/native-composer'

const words = messagesFor('de')

describe('Beschriftungen der Eingabe einer nativen Session (infrastructure/27)', () => {
  it('ohne Skills: Senden, nur Dateien mit @ und der gewöhnliche Platzhalter', () => {
    expect(composerTexts({ planning: false, skills: false }, words)).toEqual({
      send: words.nativeChat.send,
      add: words.nativeReferences.add,
      addTitle: words.nativeReferences.files + ' (@)',
      placeholder: words.nativeChat.placeholder
    })
  })

  it('mit Skills nennt Hinzufügen beides; der Plan-Modus hat eigenen Knopf und Platzhalter', () => {
    expect(composerTexts({ planning: false, skills: true }, words)).toMatchObject({
      add: words.nativeReferences.addBoth,
      addTitle: words.nativeReferences.addBoth,
      placeholder: words.nativeChat.withSkills
    })
    expect(composerTexts({ planning: true, skills: true }, words)).toMatchObject({
      send: words.nativePlan.create,
      placeholder: words.nativePlan.mode
    })
  })
})

describe('Tasten im Feld (infrastructure/27)', () => {
  const enter = { key: 'Enter', shiftKey: false, isComposing: false }

  it('sendet mit Enter, wenn es darf; sonst bleibt die Zeile ohne Umbruch', () => {
    expect(composerKey(enter, false, true)).toBe('send')
    expect(composerKey(enter, false, false)).toBe('hold')
  })

  it('Umschalt+Enter, andere Tasten und das Zusammensetzen gehören dem Feld', () => {
    expect(composerKey({ ...enter, shiftKey: true }, false, true)).toBe('none')
    expect(composerKey({ ...enter, key: 'a' }, false, true)).toBe('none')
    expect(composerKey({ ...enter, isComposing: true }, true, true)).toBe('none')
  })

  it('Enter während einer Eingabemethode sendet nie: isComposing oder keyCode 229 (native-agent-sessions/59)', () => {
    expect(composerKey({ ...enter, isComposing: true }, false, true)).toBe('none')
    expect(composerKey({ ...enter, keyCode: 229 }, false, true)).toBe('none')
    expect(composerKey({ ...enter, keyCode: 229 }, false, false)).toBe('none')
    expect(composerKey({ ...enter, keyCode: 13 }, false, true)).toBe('send')
  })

  it('ist die Auswahl nach @ offen, gehört ihr jede Taste', () => {
    expect(composerKey(enter, true, true)).toBe('picker')
    expect(composerKey({ ...enter, key: 'ArrowDown' }, true, false)).toBe('picker')
  })
})

describe('„Interaktiv darstellen“ nach Fähigkeit (agent-driven-interactions/41)', () => {
  const read = (interactions?: 'confirmed' | 'unconfirmed' | 'unsupported') => ({
    version: '1',
    models: [],
    profiles: [],
    features: interactions ? { interactions } : {}
  })

  it('nur, wenn der Anbieter den Server annehmen kann', () => {
    expect(offersInteractions(read('confirmed'))).toBe(true)
    expect(offersInteractions(read('unconfirmed'))).toBe(true)
    expect(offersInteractions(read('unsupported'))).toBe(false)
    expect(offersInteractions(read())).toBe(false)
    expect(offersInteractions(undefined)).toBe(false)
  })
})

describe('Einstellungen der Eingabe einer nativen Session', () => {
  const snapshot = { phase: 'free', providerId: 'codex' } as NativeSnapshot
  const capabilities = {} as NativeCapabilities
  const options = {} as NativeDraft['options']

  it('zeigt den Stand der Session, im Entwurf einer neuen Session ihren Anbieter', () => {
    expect(composerSettings(snapshot, undefined, options, capabilities, false)).toEqual({
      snapshot,
      capabilities,
      modelValue: options
    })
    expect(
      composerSettings(undefined, 'claude' as NativeSnapshot['providerId'], options, capabilities, false)?.snapshot
    ).toEqual({
      phase: 'draft',
      providerId: 'claude'
    })
  })

  it('ohne Stand, Optionen oder Fähigkeiten und mit einer Mail im Entwurf: keine', () => {
    expect(composerSettings(undefined, undefined, options, capabilities, false)).toBeUndefined()
    expect(composerSettings(snapshot, undefined, undefined, capabilities, false)).toBeUndefined()
    expect(composerSettings(snapshot, undefined, options, undefined, false)).toBeUndefined()
    expect(composerSettings(snapshot, undefined, options, capabilities, true)).toBeUndefined()
  })
})
