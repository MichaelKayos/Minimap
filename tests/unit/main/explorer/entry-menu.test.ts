import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import type { EntryMenuOffer } from '@src/shared/entry-menu-commands'
import { entryMenuItems } from '@src/main/explorer/entry-menu'

const offer = (fields: Partial<EntryMenuOffer> = {}): EntryMenuOffer => ({
  canInsert: true,
  canOpenBeside: true,
  newSession: false,
  newSessionFiles: 1,
  canOpenDefault: true,
  ...fields
})
/** Die Titel; ein Strich davor steht als leerer Text. */
const labels = (fields: Partial<EntryMenuOffer>, language: 'de' | 'en' = 'de'): string[] =>
  entryMenuItems(messagesFor(language), 'win32', offer(fields)).flatMap(({ label, separated }) =>
    separated ? ['', label] : [label]
  )

describe('Rechtsklick-Menü eines Eintrags, als Daten ohne Electron (architecture/93)', () => {
  it('zeigt „Neue Session mit Datei…“ nur, wenn angeboten (Dateien im Explorer), gleich nach „In Session einfügen“', () => {
    expect(labels({ newSession: true })).toEqual([
      'In Session einfügen',
      'Neue Session mit Datei…',
      'In neuem Tab öffnen',
      'Rechts daneben öffnen',
      'Darunter öffnen',
      'Im Standardprogramm öffnen',
      'Im Datei-Explorer zeigen',
      'Pfad kopieren',
      '',
      'Löschen …'
    ])
    expect(labels({ newSession: true }, 'en')).toContain('New Session with File…')
    // Ein Ordner (oder die Kopfzeile der Vorschau): ohne den Eintrag.
    expect(labels({ newSession: false, canOpenBeside: false })).toEqual([
      'In Session einfügen',
      'Rechts daneben öffnen',
      'Darunter öffnen',
      'Im Standardprogramm öffnen',
      'Im Datei-Explorer zeigen',
      'Pfad kopieren',
      '',
      'Löschen …'
    ])
  })

  it('bietet „Terminal hier öffnen“ nur an Ordnern, auch ohne Claude Code (terminal/46)', () => {
    expect(labels({ folder: true, canOpenBeside: false, canStartSession: false })).toEqual([
      'In Session einfügen',
      'Hier importieren …',
      'Terminal hier öffnen',
      'Rechts daneben öffnen',
      'Darunter öffnen',
      'Im Standardprogramm öffnen',
      'Im Datei-Explorer zeigen',
      'Pfad kopieren',
      '',
      'Löschen …'
    ])
    expect(labels({ folder: true }, 'en')).toContain('Open Terminal Here')
    const item = entryMenuItems(messagesFor('de'), 'win32', offer({ folder: true, canStartSession: false })).find(
      ({ id }) => id === 'entry-terminal-here'
    )
    expect(item?.enabled).toBe(true)
    expect(labels({ newSession: true }).join()).not.toContain('Terminal hier öffnen')
    expect(labels({}).join()).not.toContain('Terminal hier öffnen')
  })

  it('bietet „Neu laden“ nur im Kopfmenü der Vorschau an', () => {
    expect(labels({ reload: true, canOpenBeside: false })).toEqual([
      'In Session einfügen',
      'Neu laden',
      'Rechts daneben öffnen',
      'Darunter öffnen',
      'Im Standardprogramm öffnen',
      'Im Datei-Explorer zeigen',
      'Pfad kopieren',
      '',
      'Löschen …'
    ])
    expect(labels({ reload: true }, 'en')).toContain('Reload')
    expect(labels({}).join()).not.toContain('Neu laden')
  })

  it('nennt die aktive Session, in die eingefügt wird (app-rahmen/39)', () => {
    expect(labels({ insertTitle: 'Startseite entwerfen' })[0]).toBe('In „Startseite entwerfen“ einfügen')
    expect(labels({ insertTitle: 'Startseite entwerfen' }, 'en')[0]).toBe('Insert into “Startseite entwerfen”')
    expect(labels({})[0]).toBe('In Session einfügen')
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
      entryMenuItems(messagesFor('de'), 'win32', offer({ newSession: true, canStartSession })).find(
        ({ label }) => label === 'Neue Session mit Datei…'
      )!
    expect(item(false).enabled).toBe(false)
    expect(item(true).enabled).toBe(true)
  })

  it('ist reine Daten: Kennung, Titel, wählbar und Strich, ohne Aktion', () => {
    expect(entryMenuItems(messagesFor('de'), 'win32', offer({ newSession: true }))).toEqual([
      { id: 'entry-insert', label: 'In Session einfügen', enabled: true, separated: false },
      { id: 'entry-new-session', label: 'Neue Session mit Datei…', enabled: true, separated: false },
      { id: 'entry-new-tab', label: 'In neuem Tab öffnen', enabled: true, separated: false },
      { id: 'entry-beside', label: 'Rechts daneben öffnen', enabled: true, separated: false },
      { id: 'entry-below', label: 'Darunter öffnen', enabled: true, separated: false },
      { id: 'entry-open-default', label: 'Im Standardprogramm öffnen', enabled: true, separated: false },
      { id: 'entry-show-in-folder', label: 'Im Datei-Explorer zeigen', enabled: true, separated: false },
      { id: 'entry-copy-path', label: 'Pfad kopieren', enabled: true, separated: false },
      { id: 'entry-delete', label: 'Löschen …', enabled: true, separated: true }
    ])
  })

  it('sperrt Einfügen, Daneben, Darunter und Standardprogramm nach den Angaben', () => {
    const items = entryMenuItems(
      messagesFor('de'),
      'win32',
      offer({ canInsert: false, canOpenBeside: false, canOpenDefault: false })
    )
    // Jeder Eintrag trägt seine Kennung aus dem Register (user-interface/05).
    expect(items.map(({ id }) => id)).toEqual([
      'entry-insert',
      'entry-beside',
      'entry-below',
      'entry-open-default',
      'entry-show-in-folder',
      'entry-copy-path',
      'entry-delete'
    ])
    expect(items.map(({ enabled }) => enabled)).toEqual([false, false, false, false, true, true, true])
  })

  it('bietet „In neuem Tab öffnen“ nur an Dateien im Explorer, die in keinem Feld stehen (app-rahmen/92)', () => {
    expect(labels({})).toContain('In neuem Tab öffnen')
    expect(labels({}, 'en')).toContain('Open in new tab')
    expect(labels({ inPane: true })).not.toContain('In neuem Tab öffnen')
    expect(labels({ folder: true, canOpenBeside: false })).not.toContain('In neuem Tab öffnen')
    expect(labels({ reload: true, canOpenBeside: false })).not.toContain('In neuem Tab öffnen')
  })

  it('„Rechts daneben öffnen“ und „Darunter öffnen“ haben eigene Kennungen (app-rahmen/38)', () => {
    const items = entryMenuItems(messagesFor('de'), 'win32', offer())
    expect(items.find(({ label }) => label === 'Rechts daneben öffnen')!.id).toBe('entry-beside')
    expect(items.find(({ label }) => label === 'Darunter öffnen')!.id).toBe('entry-below')
    expect(labels({}, 'en')).toEqual(expect.arrayContaining(['Open to the Right', 'Open Below']))
  })

  it('zeigt bei einer Datei, die schon in einem Feld steht, „Feld aktivieren“ und sperrt „daneben“ (app-rahmen/39)', () => {
    const items = entryMenuItems(messagesFor('de'), 'win32', offer({ inPane: true }))
    expect(labels({ inPane: true })).toEqual([
      'In Session einfügen',
      'Feld aktivieren',
      'Rechts daneben öffnen',
      'Darunter öffnen',
      'Im Standardprogramm öffnen',
      'Im Datei-Explorer zeigen',
      'Pfad kopieren',
      '',
      'Löschen …'
    ])
    const enabled = (label: string): boolean | undefined => items.find((item) => item.label === label)!.enabled
    expect(enabled('Rechts daneben öffnen')).toBe(false)
    expect(enabled('Darunter öffnen')).toBe(false)
    // „@pfad einfügen“ und „Pfad kopieren“ bleiben.
    expect(enabled('In Session einfügen')).toBe(true)
    expect(enabled('Pfad kopieren')).toBe(true)
    expect(items.find(({ label }) => label === 'Feld aktivieren')!.id).toBe('entry-activate')
    // Sonst gibt es den Eintrag nicht.
    expect(labels({})).not.toContain('Feld aktivieren')
    expect(labels({ inPane: true }, 'en')).toContain('Activate Pane')
  })
})
