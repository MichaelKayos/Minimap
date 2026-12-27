import { describe, expect, it } from 'vitest'
import { opensNewTerminal } from '@src/renderer/src/frame/new-terminal-key'

const press = (fields: Partial<Parameters<typeof opensNewTerminal>[0]> = {}) => ({
  type: 'keydown',
  key: 'T',
  ctrlKey: true,
  shiftKey: true,
  altKey: false,
  metaKey: false,
  repeat: false,
  ...fields
})

describe('Kürzel „Neues Terminal“ (terminal/46)', () => {
  it.each(['win32', 'linux', 'darwin'] as const)('erkennt Strg+Umschalt+T unter %s', (host) => {
    expect(opensNewTerminal(press(), host)).toBe(true)
    expect(opensNewTerminal(press({ key: 't' }), host)).toBe(true)
  })

  it('nicht ohne Strg oder Umschalt, nicht mit Alt (AltGr) oder Cmd, nicht beim Halten', () => {
    expect(opensNewTerminal(press({ ctrlKey: false }), 'win32')).toBe(false)
    expect(opensNewTerminal(press({ shiftKey: false }), 'win32')).toBe(false)
    expect(opensNewTerminal(press({ altKey: true }), 'win32')).toBe(false)
    expect(opensNewTerminal(press({ metaKey: true }), 'darwin')).toBe(false)
    expect(opensNewTerminal(press({ repeat: true }), 'win32')).toBe(false)
    expect(opensNewTerminal(press({ type: 'keyup' }), 'win32')).toBe(false)
  })

  it('reagiert nicht auf das bisherige Kürzel mit der Akzent-Taste', () => {
    expect(opensNewTerminal(press({ key: '`' }), 'win32')).toBe(false)
    // Auf deutschen Tastaturen meldet die Akzent-Taste eine tote Taste.
    expect(opensNewTerminal(press({ key: 'Dead' }), 'win32')).toBe(false)
  })
})
