import { describe, expect, it } from 'vitest'
import { acceleratorOf, menuLettersWithCtrlShift, shortcutLabelOf } from '../../../src/shared/menu-keys'

describe('Kürzel des Menüs', () => {
  it('schreibt sie unter macOS mit Cmd, unter Windows mit Ctrl', () => {
    expect(shortcutLabelOf('darwin', 'backToGrid')).toBe('Cmd+Shift+G')
    expect(shortcutLabelOf('darwin', 'openFolder')).toBe('Cmd+O')
    expect(shortcutLabelOf('darwin', 'newSession')).toBe('Cmd+N')
    expect(shortcutLabelOf('win32', 'backToGrid')).toBe('Ctrl+Shift+G')
    expect(shortcutLabelOf('win32', 'openFolder')).toBe('Ctrl+Shift+O')
    expect(shortcutLabelOf('win32', 'newSession')).toBe('Ctrl+N')
  })

  it('lässt unter Windows Strg+O für claude, unter macOS bleibt Cmd+O', () => {
    expect(acceleratorOf('win32', 'openFolder')).toBe('Control+Shift+O')
    expect(acceleratorOf('darwin', 'openFolder')).toBe('Command+O')
  })

  it('speichert mit Cmd+S bzw. Ctrl+S', () => {
    expect(acceleratorOf('darwin', 'save')).toBe('Command+S')
    expect(acceleratorOf('win32', 'save')).toBe('Control+S')
  })

  it('nennt dem Terminal unter Windows nur die Strg+Umschalt-Buchstaben', () => {
    expect([...menuLettersWithCtrlShift('win32')].sort()).toEqual(['a', 'd', 'e', 'f', 'g', 'm', 'n', 'o', 's', 'u'])
    // Unter macOS gilt Cmd, das xterm.js ohnehin nicht anfasst.
    expect(menuLettersWithCtrlShift('darwin').size).toBe(0)
  })
})
