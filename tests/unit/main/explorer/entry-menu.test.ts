import { describe, expect, it, vi } from 'vitest'
import { messagesFor } from '../../../../src/shared/i18n'
import { entryMenuItems, type EntryMenuOffer } from '../../../../src/main/explorer/entry-menu'

const actions = {
  insert: vi.fn(),
  activate: vi.fn(),
  newSession: vi.fn(),
  openBeside: vi.fn(),
  openBelow: vi.fn(),
  openDefault: vi.fn(),
  showInFolder: vi.fn(),
  copyPath: vi.fn(),
  delete: vi.fn()
}
const offer = (fields: Partial<EntryMenuOffer> = {}): EntryMenuOffer =>
  ({ canInsert: true, canOpenBeside: true, newSession: false, newSessionFiles: 1, canOpenDefault: true, ...fields })
const labels = (fields: Partial<EntryMenuOffer>, language: 'de' | 'en' = 'de'): (string | undefined)[] =>
  entryMenuItems(messagesFor(language).dialogs.entryMenu, 'win32', offer(fields), actions)
    .map(({ label, type }) => type === 'separator' ? '' : label)

describe('Rechtsklick-Menü eines Eintrags', () => {
  it('zeigt „Neue Session mit Datei…“ nur, wenn angeboten (Dateien im Explorer), gleich nach „In Session einfügen“', () => {
    expect(labels({ newSession: true })).toEqual(['In Session einfügen', 'Neue Session mit Datei…', 'Rechts daneben öffnen',
      'Darunter öffnen', 'Im Standardprogramm öffnen', 'Im Datei-Explorer zeigen', 'Pfad kopieren', '', 'Löschen …'])
    expect(labels({ newSession: true }, 'en')).toContain('New Session with File…')
    // Ein Ordner (oder die Kopfzeile der Vorschau): ohne den Eintrag.
    expect(labels({ newSession: false, canOpenBeside: false })).toEqual(['In Session einfügen', 'Rechts daneben öffnen',
      'Darunter öffnen', 'Im Standardprogramm öffnen', 'Im Datei-Explorer zeigen', 'Pfad kopieren', '', 'Löschen …'])
  })

  it('nennt bei mehreren markierten Dateien deren Zahl (session-templates/10)', () => {
    expect(labels({ newSession: true, newSessionFiles: 3 })[1]).toBe('Neue Session mit 3 Dateien…')
    expect(labels({ newSession: true, newSessionFiles: 3 }, 'en')[1]).toBe('New Session with 3 Files…')
    expect(labels({ newSession: true, newSessionFiles: 1 })[1]).toBe('Neue Session mit Datei…')
    // Ohne den Eintrag hilft auch eine Zahl nichts.
    expect(labels({ newSession: false, newSessionFiles: 3 }).join()).not.toContain('Neue Session')
  })

  it('„Neue Session mit Datei…“ ist aus, solange Claude Code nicht bereit ist (app-rahmen/32)', () => {
    const item = (canStartSession?: boolean) =>
      entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32', offer({ newSession: true, canStartSession }), actions)
        .find(({ label }) => label === 'Neue Session mit Datei…')!
    expect(item(false).enabled).toBe(false)
    expect(item(true).enabled).toBe(true)
  })

  it('ruft beim Wählen die Aktion des Eintrags auf', () => {
    const items = entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32', offer({ newSession: true }), actions)
    const item = items.find(({ label }) => label === 'Neue Session mit Datei…')!
    expect(item.enabled).not.toBe(false)
    ;(item.click as () => void)()
    expect(actions.newSession).toHaveBeenCalledOnce()
    expect(actions.insert).not.toHaveBeenCalled()
  })

  it('sperrt Einfügen, Daneben, Darunter und Standardprogramm nach den Angaben', () => {
    const items = entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32',
      offer({ canInsert: false, canOpenBeside: false, canOpenDefault: false }), actions)
    expect(items.map(({ enabled }) => enabled)).toEqual([false, false, false, false, undefined, undefined, undefined, undefined])
  })

  it('„Rechts daneben öffnen“ und „Darunter öffnen“ rufen ihre Aktion (app-rahmen/38)', () => {
    const items = entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32', offer(), actions)
    ;(items.find(({ label }) => label === 'Rechts daneben öffnen')!.click as () => void)()
    ;(items.find(({ label }) => label === 'Darunter öffnen')!.click as () => void)()
    expect(actions.openBeside).toHaveBeenCalledOnce()
    expect(actions.openBelow).toHaveBeenCalledOnce()
    expect(labels({}, 'en')).toEqual(expect.arrayContaining(['Open to the Right', 'Open Below']))
  })

  it('zeigt bei einer Datei, die schon in einem Feld steht, „Feld aktivieren“ und sperrt „daneben“ (app-rahmen/39)', () => {
    const items = entryMenuItems(messagesFor('de').dialogs.entryMenu, 'win32', offer({ inPane: true }), actions)
    expect(items.map(({ label }) => label)).toEqual(['In Session einfügen', 'Feld aktivieren', 'Rechts daneben öffnen',
      'Darunter öffnen', 'Im Standardprogramm öffnen', 'Im Datei-Explorer zeigen', 'Pfad kopieren', undefined, 'Löschen …'])
    const enabled = (label: string): boolean | undefined => items.find((item) => item.label === label)!.enabled
    expect(enabled('Rechts daneben öffnen')).toBe(false)
    expect(enabled('Darunter öffnen')).toBe(false)
    // „@pfad einfügen“ und „Pfad kopieren“ bleiben.
    expect(enabled('In Session einfügen')).toBe(true)
    expect(enabled('Pfad kopieren')).toBeUndefined()
    ;(items.find(({ label }) => label === 'Feld aktivieren')!.click as () => void)()
    expect(actions.activate).toHaveBeenCalledOnce()
    // Sonst gibt es den Eintrag nicht.
    expect(labels({})).not.toContain('Feld aktivieren')
    expect(labels({ inPane: true }, 'en')).toContain('Activate Pane')
  })
})
