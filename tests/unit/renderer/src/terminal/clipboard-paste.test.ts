import { describe, expect, it } from 'vitest'
import { pathsAsText } from '../../../../../src/renderer/src/terminal/clipboard-paste'

describe('Kopierte Dateien im Terminal', () => {
  it('setzt Pfade mit Leerzeichen in Anführungszeichen und trennt mit Leerzeichen', () => {
    expect(pathsAsText(['D:\\Projects\\test\\a b.txt', 'C:\\Windows\\win.ini'])).toBe(
      '"D:\\Projects\\test\\a b.txt" C:\\Windows\\win.ini '
    )
  })
})
