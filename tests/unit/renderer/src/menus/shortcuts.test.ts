import { describe, expect, it } from 'vitest'
import { shortcutsFor } from '../../../../../src/renderer/src/menus/shortcuts'

describe('Kürzel je System', () => {
  it('nimmt unter macOS Cmd', () => {
    const shortcuts = shortcutsFor({ id: 'darwin' })
    expect(shortcuts.modifier).toBe('metaKey')
    expect(shortcuts.label('Enter')).toBe('Cmd+Enter')
    expect(shortcuts.titled('Zurück zum Raster', 'backToGrid')).toBe('Zurück zum Raster (Cmd+Shift+G)')
    expect(shortcuts.command('openFolder')).toBe('Cmd+O')
  })

  it('nimmt unter Windows Strg und schreibt es wie das Menü', () => {
    const shortcuts = shortcutsFor({ id: 'win32' })
    expect(shortcuts.modifier).toBe('ctrlKey')
    expect(shortcuts.label('P')).toBe('Ctrl+P')
    expect(shortcuts.titled('Back to grid', 'backToGrid')).toBe('Back to grid (Ctrl+Shift+G)')
    expect(shortcuts.command('openFolder')).toBe('Ctrl+Shift+O')
  })
})
