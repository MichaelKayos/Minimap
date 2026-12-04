import { describe, expect, it } from 'vitest'
import { shortcutsFor } from './shortcuts'

describe('Kürzel je System', () => {
  it('nimmt unter macOS Cmd', () => {
    const shortcuts = shortcutsFor({ id: 'darwin' })
    expect(shortcuts.modifier).toBe('metaKey')
    expect(shortcuts.label('Enter')).toBe('Cmd+Enter')
  })

  it('nimmt unter Windows Strg und schreibt es wie das Menü', () => {
    const shortcuts = shortcutsFor({ id: 'win32' })
    expect(shortcuts.modifier).toBe('ctrlKey')
    expect(shortcuts.label('P')).toBe('Ctrl+P')
  })
})
