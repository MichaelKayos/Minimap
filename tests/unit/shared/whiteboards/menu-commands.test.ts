import { describe, expect, it } from 'vitest'
import { menuEntries, uiCommands } from '@src/shared/commands'
import { de } from '@src/shared/i18n/de'
import { whiteboardMenuCommands } from '@src/shared/whiteboards/menu-commands'

describe('Kontextmenü im Editor eines Whiteboards (whiteboard-canvas/07)', () => {
  it('am Board nur „Details öffnen“', () => {
    const entries = menuEntries(whiteboardMenuCommands, de, { selection: false, editable: true }, 'win32')
    expect(entries.map(({ label }) => label)).toEqual(['Details öffnen'])
  })

  it('an der Auswahl dazu „Entfernen“, abgesetzt und gesperrt, solange sich nichts ändern lässt', () => {
    const entries = menuEntries(whiteboardMenuCommands, de, { selection: true, editable: true }, 'win32')
    expect(entries.map(({ label }) => label)).toEqual(['Details öffnen', 'Entfernen'])
    expect(entries[1]).toMatchObject({ separated: true, danger: true, enabled: true })
    const readOnly = menuEntries(whiteboardMenuCommands, de, { selection: true, editable: false }, 'win32')
    expect(readOnly[1]?.enabled).toBe(false)
  })

  it('die Kennungen tragen den Präfix des Menüs und kommen in den Tasten der Oberfläche nicht vor', () => {
    const ids = Object.keys(whiteboardMenuCommands)
    expect(ids.every((id) => id.startsWith('whiteboard-'))).toBe(true)
    expect(ids.filter((id) => id in uiCommands)).toEqual([])
  })
})
