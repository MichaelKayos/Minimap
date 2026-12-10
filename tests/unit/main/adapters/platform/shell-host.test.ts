import type { Stats } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isFileOrLink } from '../../../../../src/main/adapters/platform/shell-host'

/** Was `lstat` über einen Eintrag sagt. */
const entry = (kind: 'file' | 'link' | 'directory') => () =>
  ({ isFile: () => kind === 'file', isSymbolicLink: () => kind === 'link' }) as Stats

describe('Einträge für pwsh (terminal/42, Entscheidung 5)', () => {
  it('zählt eine Datei und einen Verweis wie den App-Alias aus dem Microsoft Store', () => {
    expect(isFileOrLink('C:\\Tools\\pwsh.exe', entry('file'))).toBe(true)
    expect(isFileOrLink('C:\\Users\\a\\AppData\\Local\\Microsoft\\WindowsApps\\pwsh.exe', entry('link'))).toBe(true)
  })

  it('ein Ordner namens pwsh.exe zählt nicht, ein fehlender Eintrag auch nicht', () => {
    expect(isFileOrLink('C:\\Tools\\pwsh.exe', entry('directory'))).toBe(false)
    expect(
      isFileOrLink('C:\\Tools\\pwsh.exe', () => {
        throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
      })
    ).toBe(false)
  })
})
