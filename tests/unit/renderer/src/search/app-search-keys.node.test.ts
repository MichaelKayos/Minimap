import { describe, expect, it } from 'vitest'
import {
  activeHitId,
  appSearchKey,
  slashOpensSearch,
  steppedIndex,
  type AppSearchKeyPress
} from '@src/renderer/src/search/app-search-keys'

const press = (fields: Partial<AppSearchKeyPress>): AppSearchKeyPress => ({
  key: 'a',
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  isComposing: false,
  repeat: false,
  inField: true,
  ...fields
})

describe('Tasten der Suche (suche/02, Q6)', () => {
  it('Esc schließt überall im Dialog; Mod+K schließt sie wieder', () => {
    expect(appSearchKey(press({ key: 'Escape', inField: false }), 'win32')).toEqual({
      action: 'close',
      swallowed: true
    })
    expect(appSearchKey(press({ key: 'k', ctrlKey: true }), 'win32').action).toBe('close')
    expect(appSearchKey(press({ key: 'k', metaKey: true }), 'darwin').action).toBe('close')
    expect(appSearchKey(press({ key: 'k', ctrlKey: true }), 'darwin').action).toBeUndefined()
  })

  it('Pfeile wählen, Enter öffnet, Mod+Enter daneben; nur im Feld', () => {
    expect(appSearchKey(press({ key: 'ArrowDown' }), 'linux').action).toBe('next')
    expect(appSearchKey(press({ key: 'ArrowUp' }), 'linux').action).toBe('previous')
    expect(appSearchKey(press({ key: 'Enter' }), 'linux').action).toBe('open')
    expect(appSearchKey(press({ key: 'Enter', ctrlKey: true }), 'linux').action).toBe('open-beside')
    expect(appSearchKey(press({ key: 'Enter', metaKey: true }), 'darwin').action).toBe('open-beside')
    expect(appSearchKey(press({ key: 'ArrowDown', inField: false }), 'linux')).toEqual({
      action: undefined,
      swallowed: false
    })
  })

  it('ein wiederholtes Enter öffnet nichts, wird aber verbraucht', () => {
    expect(appSearchKey(press({ key: 'Enter', repeat: true }), 'win32')).toEqual({ action: undefined, swallowed: true })
  })

  it('Strg+Tab und Strg+Umschalt+Tab wechseln den Reiter, auf jedem System mit Strg; Tab allein bleibt normal', () => {
    for (const host of ['win32', 'darwin', 'linux'] as const) {
      expect(appSearchKey(press({ key: 'Tab', ctrlKey: true, inField: false }), host).action).toBe('next-tab')
      expect(appSearchKey(press({ key: 'Tab', ctrlKey: true, shiftKey: true }), host).action).toBe('previous-tab')
    }
    expect(appSearchKey(press({ key: 'Tab' }), 'win32')).toEqual({ action: undefined, swallowed: false })
  })

  it('während der Eingabe mit dem Editor nimmt die Suche keine Taste', () => {
    expect(appSearchKey(press({ key: 'Enter', isComposing: true }), 'win32')).toEqual({
      action: undefined,
      swallowed: false
    })
  })

  it('Mod+F und Mod+P wechseln bei offener Suche in „Sessions“ und „Dateien“, überall im Dialog', () => {
    expect(appSearchKey(press({ key: 'f', ctrlKey: true, inField: false }), 'win32')).toEqual({
      action: 'sessions-tab',
      swallowed: true
    })
    expect(appSearchKey(press({ key: 'p', ctrlKey: true }), 'linux').action).toBe('files-tab')
    expect(appSearchKey(press({ key: 'p', metaKey: true }), 'darwin').action).toBe('files-tab')
    expect(appSearchKey(press({ key: 'f', ctrlKey: true, shiftKey: true }), 'win32').action).toBeUndefined()
  })

  it('die Markierung bleibt an den Enden stehen; ohne Treffer bleibt sie bei 0 und hat keine Kennung', () => {
    expect(steppedIndex(3, 2, 1)).toBe(2)
    expect(steppedIndex(3, 0, -1)).toBe(0)
    expect(steppedIndex(3, 1, 1)).toBe(2)
    expect(steppedIndex(0, 0, 1)).toBe(0)
    expect(activeHitId(3, 1)).toBe('app-search-hit-1')
    expect(activeHitId(0, 0)).toBeUndefined()
  })
})

describe('`/` im Bereich Sessions der Seitenleiste (suche/07, Q27)', () => {
  const press = (key: string, fields: Partial<AppSearchKeyPress> = {}) => ({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    isComposing: false,
    ...fields
  })

  it('öffnet die Suche, auch mit Umschalt (deutsche Tastatur), nicht beim Tippen', () => {
    expect(slashOpensSearch(press('/'), false)).toBe(true)
    expect(slashOpensSearch(press('/', { shiftKey: true }), false)).toBe(true)
    expect(slashOpensSearch(press('/'), true)).toBe(false)
  })

  it('nicht mit Strg, Cmd oder Alt, nicht beim Zusammensetzen und nicht mit anderen Tasten', () => {
    expect(slashOpensSearch(press('/', { ctrlKey: true }), false)).toBe(false)
    expect(slashOpensSearch(press('/', { metaKey: true }), false)).toBe(false)
    expect(slashOpensSearch(press('/', { altKey: true }), false)).toBe(false)
    expect(slashOpensSearch(press('/', { isComposing: true }), false)).toBe(false)
    expect(slashOpensSearch(press('7'), false)).toBe(false)
  })
})
