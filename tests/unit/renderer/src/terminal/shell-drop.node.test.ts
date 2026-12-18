import { describe, expect, it } from 'vitest'
import { entryOnDisk, shellDropText } from '@src/renderer/src/terminal/shell-drop'

describe('Der absolute Pfad eines Eintrags aus dem Baum (terminal/61)', () => {
  it('setzt Wurzel und Eintrag unter Windows mit \\ zusammen', () => {
    expect(entryOnDisk('C:\\Projekte\\Minimap', 'docs/Mein Konzept.md', 'win32')).toBe(
      'C:\\Projekte\\Minimap\\docs\\Mein Konzept.md'
    )
    expect(entryOnDisk('C:\\', 'a.txt', 'win32')).toBe('C:\\a.txt')
  })

  it('setzt sie unter macOS und Linux mit / zusammen', () => {
    expect(entryOnDisk('/Users/ich/Minimap', 'src/a b.ts', 'darwin')).toBe('/Users/ich/Minimap/src/a b.ts')
    expect(entryOnDisk('/home/ich/', 'docs', 'linux')).toBe('/home/ich/docs')
  })

  it('nimmt für den leeren Eintrag die Wurzel selbst', () => {
    expect(entryOnDisk('/home/ich/Minimap', '', 'linux')).toBe('/home/ich/Minimap')
  })
})

describe('Was ein Ablegen auf einer Shell einfügt', () => {
  const files =
    (...paths: string[]) =>
    () =>
      paths

  it('nimmt den Eintrag aus dem Baum, absolut und in der Schreibweise der Shell', () => {
    expect(
      shellDropText({ shell: 'pwsh', system: 'win32', root: 'C:\\Projekte\\Minimap' }, 'docs/$a.md', files())
    ).toBe('"C:\\Projekte\\Minimap\\docs\\`$a.md" ')
    expect(shellDropText({ shell: 'zsh', system: 'darwin', root: '/Users/ich/M' }, "it's", files())).toBe(
      "'/Users/ich/M/it'\\''s' "
    )
  })

  it('nimmt den Eintrag unter Linux mit / und POSIX-Quoting (testing/64)', () => {
    expect(shellDropText({ shell: 'bash', system: 'linux', root: '/home/ich/M' }, 'docs/a b.md', files())).toBe(
      "'/home/ich/M/docs/a b.md' "
    )
  })

  it('schreibt unter Windows die Dateien von außen ohne bekannte Shell wie PowerShell (testing/64)', () => {
    expect(
      shellDropText({ shell: undefined, system: 'win32', root: 'C:\\r' }, undefined, files('C:\\a b\\c.txt'))
    ).toBe('"C:\\a b\\c.txt" ')
  })

  it('nimmt sonst die Dateien von außen, mehrere durch Leerzeichen getrennt', () => {
    expect(
      shellDropText({ shell: 'bash', system: 'linux', root: '/r' }, undefined, files('/home/a b', '/home/c'))
    ).toBe("'/home/a b' '/home/c' ")
  })

  it('fügt ohne Wurzel der Umgebung keinen Eintrag aus dem Baum ein', () => {
    expect(shellDropText({ shell: 'bash', system: 'linux', root: undefined }, 'a', files())).toBeUndefined()
  })

  it('fügt nichts ein, wenn kein Pfad bleibt', () => {
    expect(shellDropText({ shell: 'bash', system: 'linux', root: '/r' }, undefined, files())).toBeUndefined()
    expect(shellDropText({ shell: 'bash', system: 'linux', root: '/r' }, undefined, files('', '/a\rb'))).toBeUndefined()
  })
})
