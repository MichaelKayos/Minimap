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

  it('legt die Kürzel der Felder fest: Schließen mit Umschalt+W, Nachbarfeld mit Cmd/Strg+Alt+Pfeil (app-rahmen/41)', () => {
    expect(shortcutLabelOf('darwin', 'closePane')).toBe('Cmd+Shift+W')
    expect(shortcutLabelOf('win32', 'closePane')).toBe('Ctrl+Shift+W')
    expect(shortcutLabelOf('linux', 'paneLeft')).toBe('Ctrl+Alt+Left')
    expect(shortcutLabelOf('darwin', 'paneDown')).toBe('Cmd+Alt+Down')
    expect(acceleratorOf('win32', 'paneUp')).toBe('Control+Alt+Up')
    expect(acceleratorOf('darwin', 'paneRight')).toBe('Command+Alt+Right')
  })

  it('„Neues Terminal“ ist überall Strg+Umschalt+`, auch unter macOS (terminal/46, Entscheidung 17)', () => {
    expect(acceleratorOf('win32', 'newTerminal')).toBe('Control+Shift+`')
    expect(acceleratorOf('linux', 'newTerminal')).toBe('Control+Shift+`')
    expect(acceleratorOf('darwin', 'newTerminal')).toBe('Control+Shift+`')
    expect(shortcutLabelOf('darwin', 'newTerminal')).toBe('Ctrl+Shift+`')
  })

  it('nennt dem Terminal unter Windows nur die Strg+Umschalt-Buchstaben', () => {
    expect([...menuLettersWithCtrlShift('win32')].sort()).toEqual([
      'a',
      'd',
      'e',
      'f',
      'g',
      'm',
      'n',
      'o',
      's',
      'u',
      'w'
    ])
    // Unter macOS gilt Cmd, das xterm.js ohnehin nicht anfasst.
    expect(menuLettersWithCtrlShift('darwin').size).toBe(0)
  })
})
