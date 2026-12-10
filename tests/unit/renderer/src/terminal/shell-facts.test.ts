import { describe, expect, it } from 'vitest'
import { de } from '../../../../../src/shared/i18n/de'
import { en } from '../../../../../src/shared/i18n/en'
import { folderName, shellStateWord, shellTitle } from '../../../../../src/renderer/src/terminal/shell-facts'

describe('Was eine Shell von sich sagt (terminal/42)', () => {
  it('nennt den Ordner ohne Pfad, unter Windows wie unter Unix', () => {
    expect(folderName('C:\\arbeit\\projekt')).toBe('projekt')
    expect(folderName('/Users/luis/projekt/')).toBe('projekt')
    expect(folderName(undefined)).toBe('')
  })

  it('heißt „Terminal · Ordner“, ohne bekannten Ordner nur „Terminal“', () => {
    expect(shellTitle({ state: 'open', folder: '/home/luis/minimap' }, de.environment.shell)).toBe('Terminal · minimap')
    expect(shellTitle({ state: 'open' }, en.environment.shell)).toBe('Terminal')
  })

  it('zeigt den Zustand als Wort, auf Deutsch und Englisch', () => {
    expect(shellStateWord({ state: 'open' }, de.environment.shell)).toBe('offen')
    expect(shellStateWord({ state: 'open' }, en.environment.shell)).toBe('open')
    expect(shellStateWord({ state: 'ended' }, de.environment.shell)).toBe('beendet')
  })
})
