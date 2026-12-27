import { describe, expect, it } from 'vitest'
import { planTab, tabActionOf, tabKeyOf } from '@src/renderer/src/frame/tab-keys'

type Press = Parameters<typeof tabKeyOf>[0]

const press = (input: Partial<Press> & Pick<Press, 'key'>): Press => ({
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...input
})

const ctrl = (key: string, more: Partial<Press> = {}): Press => press({ key, ctrlKey: true, ...more })
const cmd = (key: string, more: Partial<Press> = {}): Press => press({ key, metaKey: true, ...more })

describe('Tasten der Tabs (app-rahmen/98)', () => {
  it('Strg+Tab und Strg+Bild ab: nächster Tab, Strg+Umschalt+Tab und Strg+Bild auf: voriger, auf allen Systemen', () => {
    for (const host of ['darwin', 'win32', 'linux'] as const) {
      for (const terminalKeeps of [false, true]) {
        expect(tabKeyOf(ctrl('Tab'), host, terminalKeeps)).toEqual({ command: 'nextTab' })
        expect(tabKeyOf(ctrl('PageDown'), host, terminalKeeps)).toEqual({ command: 'nextTab' })
        expect(tabKeyOf(ctrl('Tab', { shiftKey: true }), host, terminalKeeps)).toEqual({ command: 'previousTab' })
        expect(tabKeyOf(ctrl('PageUp'), host, terminalKeeps)).toEqual({ command: 'previousTab' })
      }
    }
  })

  it('Mod+1 bis 8 zeigen Tab 1 bis 8, Mod+9 den letzten', () => {
    expect(tabKeyOf(ctrl('1'), 'win32', false)).toEqual({ index: 0 })
    expect(tabKeyOf(ctrl('8'), 'linux', false)).toEqual({ index: 7 })
    expect(tabKeyOf(ctrl('9'), 'win32', false)).toEqual({ command: 'lastTab' })
    expect(tabKeyOf(cmd('3'), 'darwin', false)).toEqual({ index: 2 })
    expect(tabKeyOf(cmd('9'), 'darwin', false)).toEqual({ command: 'lastTab' })
    // An der Taste, wenn das Layout ein anderes Zeichen gibt (AZERTY: „&“ auf der 1).
    expect(tabKeyOf(ctrl('&', { code: 'Digit1' }), 'win32', false)).toEqual({ index: 0 })
  })

  it('unter Windows und Linux gehen Strg+1 bis 9 und Strg+T im Terminal an die CLI; unter macOS wirken Cmd+1 bis 9 überall', () => {
    for (const host of ['win32', 'linux'] as const) {
      expect(tabKeyOf(ctrl('1'), host, true)).toBeUndefined()
      expect(tabKeyOf(ctrl('9'), host, true)).toBeUndefined()
      expect(tabKeyOf(ctrl('t'), host, true)).toBeUndefined()
      expect(tabKeyOf(ctrl('t'), host, false)).toEqual({ command: 'newTab' })
    }
    // `keyBelongsToTerminal` meldet unter macOS nie `true`; Cmd erreicht die CLI nicht.
    expect(tabKeyOf(cmd('t'), 'darwin', false)).toEqual({ command: 'newTab' })
    expect(tabKeyOf(cmd('1'), 'darwin', false)).toEqual({ index: 0 })
  })

  it('Mod+Umschalt+Bild auf und ab verschieben den Tab (app-rahmen/99), auch im Terminal', () => {
    expect(tabKeyOf(ctrl('PageUp', { shiftKey: true }), 'win32', true)).toEqual({ command: 'moveTabLeft' })
    expect(tabKeyOf(ctrl('PageDown', { shiftKey: true }), 'linux', false)).toEqual({ command: 'moveTabRight' })
    expect(tabKeyOf(cmd('PageUp', { shiftKey: true }), 'darwin', false)).toEqual({ command: 'moveTabLeft' })
  })

  it('andere Tasten sind keine: Strg+Umschalt+T („Neues Terminal“), Mod+W, Cmd+T unter Windows, Strg+Alt+1, Mod+0', () => {
    expect(tabKeyOf(ctrl('T', { shiftKey: true }), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(ctrl('w'), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(cmd('w'), 'darwin', false)).toBeUndefined()
    expect(tabKeyOf(cmd('t'), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(ctrl('t'), 'darwin', false)).toBeUndefined()
    expect(tabKeyOf(ctrl('1', { altKey: true }), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(ctrl('1', { shiftKey: true }), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(ctrl('0'), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(press({ key: 'Tab' }), 'win32', false)).toBeUndefined()
    expect(tabKeyOf(ctrl('1', { isComposing: true }), 'win32', false)).toBeUndefined()
  })
})

describe('Schritte in der Leiste', () => {
  const ids = [4, 7, 9]

  it('nächster und voriger Tab in der Folge der Leiste, im Kreis', () => {
    expect(planTab('next', ids, 4)).toEqual({ do: 'show', tab: 7 })
    expect(planTab('next', ids, 9)).toEqual({ do: 'show', tab: 4 })
    expect(planTab('previous', ids, 4)).toEqual({ do: 'show', tab: 9 })
    expect(planTab('previous', ids, 7)).toEqual({ do: 'show', tab: 4 })
    expect(planTab('next', [4], 4)).toEqual({ do: 'nothing' })
  })

  it('Tab n und der letzte; ein Tab, den es nicht gibt, oder der vordere: nichts', () => {
    expect(planTab({ index: 1 }, ids, 4)).toEqual({ do: 'show', tab: 7 })
    expect(planTab({ index: 5 }, ids, 4)).toEqual({ do: 'nothing' })
    expect(planTab({ index: 0 }, ids, 4)).toEqual({ do: 'nothing' })
    expect(planTab('last', ids, 4)).toEqual({ do: 'show', tab: 9 })
    expect(planTab('last', ids, 9)).toEqual({ do: 'nothing' })
  })

  it('Mod+W schließt den vorderen Tab, am letzten das Fenster', () => {
    expect(planTab('close', ids, 7)).toEqual({ do: 'close', tab: 7 })
    expect(planTab('close', [4], 4)).toEqual({ do: 'closeWindow' })
  })

  it('verschiebt den vorderen Tab um eine Stelle, nicht über den Rand', () => {
    expect(planTab({ move: 1 }, ids, 4)).toEqual({ do: 'move', tab: 4, to: 1 })
    expect(planTab({ move: -1 }, ids, 9)).toEqual({ do: 'move', tab: 9, to: 1 })
    expect(planTab({ move: -1 }, ids, 4)).toEqual({ do: 'nothing' })
    expect(planTab({ move: 1 }, ids, 9)).toEqual({ do: 'nothing' })
  })

  it('ein neuer Workspace-Tab; die Befehle unter „Gehe zu“ nennen ihre Aktion', () => {
    expect(planTab('new', ids, 4)).toEqual({ do: 'new' })
    expect(tabActionOf('closeTab')).toBe('close')
    expect(tabActionOf('moveTabRight')).toEqual({ move: 1 })
  })
})
