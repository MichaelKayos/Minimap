import { describe, expect, it } from 'vitest'
import { opensNewTerminal } from '../../../../../src/renderer/src/shell/new-terminal-key'

const press = (fields: Partial<Parameters<typeof opensNewTerminal>[0]> = {}) => ({
  type: 'keydown',
  code: 'Backquote',
  ctrlKey: true,
  shiftKey: true,
  altKey: false,
  metaKey: false,
  repeat: false,
  ...fields
})

describe('Kürzel „Neues Terminal“ (terminal/46)', () => {
  it('erkennt Strg+Umschalt an der Taste `Backquote`, egal welches Zeichen sie trägt', () => {
    expect(opensNewTerminal(press())).toBe(true)
    // Deutsche Tastatur: dieselbe Taste ist `^` bzw. eine Akzent-Taste.
    expect(opensNewTerminal({ ...press(), key: 'Dead' } as never)).toBe(true)
  })

  it('nicht ohne Strg oder Umschalt, nicht mit Alt (AltGr) oder Cmd, nicht beim Halten', () => {
    expect(opensNewTerminal(press({ ctrlKey: false }))).toBe(false)
    expect(opensNewTerminal(press({ shiftKey: false }))).toBe(false)
    expect(opensNewTerminal(press({ altKey: true }))).toBe(false)
    expect(opensNewTerminal(press({ metaKey: true }))).toBe(false)
    expect(opensNewTerminal(press({ repeat: true }))).toBe(false)
    expect(opensNewTerminal(press({ type: 'keyup' }))).toBe(false)
  })

  it('nicht an einer anderen Taste, auch wenn sie ` schreibt', () => {
    expect(opensNewTerminal(press({ code: 'Equal' }))).toBe(false)
  })
})
