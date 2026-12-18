import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { composerKey, composerTexts } from '@src/renderer/src/sessions/native-composer'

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

  it('ist die Auswahl nach @ offen, gehört ihr jede Taste', () => {
    expect(composerKey(enter, true, true)).toBe('picker')
    expect(composerKey({ ...enter, key: 'ArrowDown' }, true, false)).toBe('picker')
  })
})
