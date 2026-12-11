import { describe, expect, it } from 'vitest'
import table from '@fixtures/shell-quote/cases.json'
import { pathsForShell, quotePath, quoteStyleOf, type QuoteStyle } from '@src/shared/terminal/shell-quote'

describe('Pfad in der Schreibweise der Shell (fixtures/shell-quote, terminal/59)', () => {
  it.each(table.cases)('$shell: $note', ({ shell, style, path, quoted }) => {
    expect(quoteStyleOf(shell, 'linux')).toBe(style)
    expect(quotePath(style as QuoteStyle, path)).toBe(quoted)
  })
})

describe('Welche Schreibweise eine Shell bekommt', () => {
  it('erkennt die Shell am Namen, auch mit .exe, Ordner und Großbuchstaben', () => {
    expect(quoteStyleOf('pwsh', 'win32')).toBe('powershell')
    expect(quoteStyleOf('PowerShell.exe', 'win32')).toBe('powershell')
    expect(quoteStyleOf('C:\\Windows\\System32\\cmd.exe', 'win32')).toBe('cmd')
    expect(quoteStyleOf('/usr/local/bin/fish', 'darwin')).toBe('fish')
    expect(quoteStyleOf('zsh', 'darwin')).toBe('posix')
    expect(quoteStyleOf('dash', 'linux')).toBe('posix')
  })

  it('schreibt eine unbekannte Shell unter Windows wie PowerShell, sonst wie POSIX', () => {
    expect(quoteStyleOf('fake-shell', 'win32')).toBe('powershell')
    expect(quoteStyleOf('fake-shell', 'linux')).toBe('posix')
    expect(quoteStyleOf(undefined, 'darwin')).toBe('posix')
  })
})

describe('Mehrere Pfade für die Eingabe', () => {
  it('trennt sie durch Leerzeichen, mit einem Leerzeichen dahinter', () => {
    expect(pathsForShell('posix', ['/a b/c', '/d'])).toBe("'/a b/c' '/d' ")
    expect(pathsForShell('powershell', ['C:\\a b\\c'])).toBe('"C:\\a b\\c" ')
  })

  it('lässt leere Pfade und solche mit Steuerzeichen weg', () => {
    expect(pathsForShell('posix', ['', '/a\rrm -rf x', '/b\x1b[201~', '/c\u2028d', '/ok'])).toBe("'/ok' ")
  })

  it('gibt ohne einen übrigen Pfad nichts', () => {
    expect(pathsForShell('posix', [])).toBeUndefined()
    expect(pathsForShell('cmd', ['C:\\a\nb'])).toBeUndefined()
  })
})
