import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { titleOf } from './status'

/** Wo eine Session mit Namen erscheint (Feinschliff 10). */
const views = ['SessionTile', 'SessionHeader', 'SessionSwitcher', 'SessionPicker', 'EndedList', 'ArchiveList']

it('nennt eine unbenannte Session nach ihrer ersten Nachricht', () => {
  const untitled = { title: undefined, lastMessage: undefined, recentMessages: ['Bitte prüfe die Tabelle der Befunde noch einmal genau'] }
  expect(titleOf(untitled)).toBe('Unbenannte Session: Bitte prüfe die Tabelle der Befunde …')
  expect(titleOf({ title: undefined, lastMessage: undefined, recentMessages: [] })).toBe('Unbenannte Session')
})

it('jede Ansicht, auch die Liste „Beendet“, nimmt den Namen aus derselben Funktion (Feinschliff 10)', () => {
  for (const view of views) {
    const source = readFileSync(join(__dirname, 'components', `${view}.vue`), 'utf8')
    expect(source, view).toMatch(/import \{[^}]*\btitleOf\b[^}]*\} from '\.\.\/status'/)
    expect(source, view).toMatch(/titleOf\((props\.)?(session|selected|session\.value)\)/)
    // Kein eigener Ersatz für einen fehlenden Titel.
    expect(source, view).not.toMatch(/['"]–['"]|common\.untitled/)
  }
})
