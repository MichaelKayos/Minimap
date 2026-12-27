import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inboxShortcut } from '@src/renderer/src/agent-inbox/inbox-keys'

/** Ein Element, das nur `closest` kennt: `field` liegt in einem Eingabefeld, Dialog oder Menü. */
class FakeElement {
  readonly field: boolean
  constructor(field = false) {
    this.field = field
  }
  closest(): unknown {
    return this.field ? this : null
  }
}

function key(key: string, extra: Partial<KeyboardEvent> & { field?: boolean } = {}): KeyboardEvent {
  const { field, ...rest } = extra
  return { key, target: new FakeElement(field), defaultPrevented: false, isComposing: false, ...rest } as KeyboardEvent
}

describe('inboxShortcut: welche Taste in der Inbox wirkt (infrastructure/27)', () => {
  beforeEach(() => vi.stubGlobal('HTMLElement', FakeElement))
  afterEach(() => vi.unstubAllGlobals())

  it('Pfeile, j/k, Escape und Ende ohne Strg; mit Strg oder Cmd nur F und N, klein', () => {
    for (const name of ['ArrowDown', 'ArrowUp', 'j', 'k', 'Escape', 'End']) expect(inboxShortcut(key(name))).toBe(name)
    expect(inboxShortcut(key('F', { ctrlKey: true }))).toBe('f')
    expect(inboxShortcut(key('n', { metaKey: true }))).toBe('n')
    expect(inboxShortcut(key('j', { ctrlKey: true }))).toBeUndefined()
    expect(inboxShortcut(key('x'))).toBeUndefined()
  })

  it('nicht in Eingabefeldern, nicht mit Alt oder Umschalt, nicht beim Zusammensetzen, nicht doppelt', () => {
    expect(inboxShortcut(key('j', { field: true }))).toBeUndefined()
    expect(inboxShortcut(key('j', { altKey: true }))).toBeUndefined()
    expect(inboxShortcut(key('j', { shiftKey: true }))).toBeUndefined()
    expect(inboxShortcut(key('j', { isComposing: true }))).toBeUndefined()
    expect(inboxShortcut(key('j', { defaultPrevented: true }))).toBeUndefined()
    expect(inboxShortcut({ ...key('j'), target: null } as KeyboardEvent)).toBeUndefined()
  })
})
