// native-agent-sessions/47: Was eine Taste im Feld einer Absicht tut, und was die Session gerade zulässt.
import { describe, expect, it } from 'vitest'
import { chatState, intentKey } from '@src/renderer/src/sessions/composer-intent'
import { composing } from '@src/renderer/src/sessions/native-composer'

const key = (key: string, parts: { shiftKey?: boolean; isComposing?: boolean } = {}) => ({
  key,
  shiftKey: false,
  isComposing: false,
  ...parts
})

describe('Tasten im Feld einer Absicht', () => {
  it('Enter bedient nur die beschriftete Aktion des Felds, Umschalt+Enter macht eine Zeile', () => {
    expect(intentKey(key('Enter'), true)).toBe('act')
    expect(intentKey(key('Enter', { shiftKey: true }), true)).toBe('none')
    expect(intentKey(key('Enter'), false)).toBe('hold')
  })

  it('Escape führt zur Nachricht zurück, außer während der Komposition', () => {
    expect(intentKey(key('Escape'), true)).toBe('leave')
    expect(intentKey(key('Escape', { isComposing: true }), true)).toBe('none')
    expect(intentKey(key('Enter', { isComposing: true }), true)).toBe('none')
  })

  it('erkennt die Komposition auch an keyCode 229 ohne `isComposing` (Safari, Electron)', () => {
    expect(intentKey({ ...key('Enter'), keyCode: 229 }, true)).toBe('none')
    expect(intentKey({ ...key('Escape'), keyCode: 229 }, true)).toBe('none')
    expect(composing({ isComposing: false, keyCode: 229 })).toBe(true)
    expect(composing({ isComposing: true })).toBe(true)
    expect(composing({ isComposing: false, keyCode: 13 })).toBe(false)
  })
})

describe('Stand der Session für den Chat', () => {
  it('nennt Beobachten, Trennung, Ende und laufenden Auftrag vor dem freien Stand', () => {
    const base = { observing: false, disconnected: false, status: 'free' as const, busy: false }
    expect(chatState(base)).toBe('free')
    expect(chatState({ ...base, busy: true })).toBe('running')
    expect(chatState({ ...base, status: 'needs-you' })).toBe('running')
    expect(chatState({ ...base, status: 'ended' })).toBe('ended')
    expect(chatState({ ...base, disconnected: true, status: 'running' })).toBe('disconnected')
    expect(chatState({ ...base, observing: true, disconnected: true })).toBe('observing')
    expect(chatState({ ...base, status: undefined })).toBe('disconnected')
  })
})
