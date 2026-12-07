import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '../../shared/i18n'
import { entryMenuItems, type EntryMenuOffer } from './entry-menu'

const actions = {
  insert: vi.fn(),
  newSession: vi.fn(),
  openBeside: vi.fn(),
  openDefault: vi.fn(),
  showInFolder: vi.fn(),
  copyPath: vi.fn(),
  delete: vi.fn()
}
const offer = (fields: Partial<EntryMenuOffer> = {}): EntryMenuOffer =>
  ({ canInsert: true, canOpenBeside: true, newSession: false, canOpenDefault: true, ...fields })
const labels = (fields: Partial<EntryMenuOffer>, language: 'de' | 'en' = 'de'): (string | undefined)[] =>
  entryMenuItems(messagesFor(language).dialogs.entryMenu, 'win32', offer(fields), actions)
    .map(({ label, type }) => type === 'separator' ? '' : label)

describe('Rechtsklick-Menü eines Eintrags', () => {
  it('zeigt „Neue Session mit Datei…“ nur, wenn angeboten (Dateien im Explorer), gleich nach „In Session einfügen“', () => {
    expect(labels({ newSession: true })).toEqual(['In Session einfügen', 'Neue Session mit Datei…', 'Daneben öffnen',
      'Im Standardprogramm öffnen', 'Im Datei-Explorer zeigen', 'Pfad kopieren', '', 'Löschen …'])
    expect(labels({ newSession: true }, 'en')).toContain('New Session with File…')
    // Ein Ordner (oder die Kopfzeile der Vorschau): ohne den Eintrag.
    expect(labels({ newSession: false, canOpenBeside: false })).toEqual(['In Session einfügen', 'Daneben öffnen',
      'Im Standardprogramm öffnen', 'Im Datei-Explorer zeigen', 'Pfad kopieren', '', 'Löschen …'])
  })

  it('ruft beim Wählen die Aktion des Eintrags auf', () => {
    const items = entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32', offer({ newSession: true }), actions)
    const item = items.find(({ label }) => label === 'Neue Session mit Datei…')!
    expect(item.enabled).not.toBe(false)
    ;(item.click as () => void)()
    expect(actions.newSession).toHaveBeenCalledOnce()
    expect(actions.insert).not.toHaveBeenCalled()
  })

  it('sperrt Einfügen, Daneben und Standardprogramm nach den Angaben', () => {
    const items = entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32',
      offer({ canInsert: false, canOpenBeside: false, canOpenDefault: false }), actions)
    expect(items.map(({ enabled }) => enabled)).toEqual([false, false, false, undefined, undefined, undefined, undefined])
  })
})
