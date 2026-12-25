import { describe, expect, it } from 'vitest'
import type { AppMenuState } from '@src/shared/app-menu-commands'
import type { KeySpec } from '@src/shared/command-keys'
import type { Command } from '@src/shared/command-types'
import type { HostInfo } from '@src/shared/host'
import { messagesFor, type Language } from '@src/shared/i18n'
import type { WindowKind } from '@src/shared/key-catalog'
import {
  buildKeyOverview,
  commandApplies,
  commandPlaces,
  overviewKeyLabel,
  type OverviewArea,
  type OverviewRow
} from '@src/shared/key-overview'
import { corePlugins } from '@src/shared/plugins'
import { stoppedCommands } from '@src/shared/plugins/registry'

type PlatformId = HostInfo['id']

const de = messagesFor('de')
const en = messagesFor('en')
const hosts: PlatformId[] = ['darwin', 'win32', 'linux']
const windows: WindowKind[] = ['environment', 'start']

const overview = (host: PlatformId, window: WindowKind = 'environment', m = de): OverviewArea[] =>
  buildKeyOverview({ host, window, m })
const areaIds = (areas: OverviewArea[]): string[] => areas.map(({ id }) => id)
const rows = (areas: OverviewArea[]): OverviewRow[] => areas.flatMap((area) => area.rows)
const rowOf = (areas: OverviewArea[], id: string): OverviewRow | undefined =>
  rows(areas).find((row) => row.ids.includes(id))
const rowsIn = (all: OverviewArea[], id: string): readonly OverviewRow[] =>
  all.find((area) => area.id === id)?.rows ?? []
const keysOf = (areas: OverviewArea[], id: string): readonly string[] | undefined => rowOf(areas, id)?.keys

describe('Übersicht der Tastenkürzel: Bereiche (hotkeys-anzeigen/02)', () => {
  it('im Umgebungsfenster unter macOS in der Reihenfolge der Spec, ohne Terminal', () => {
    expect(areaIds(overview('darwin'))).toEqual(['general', 'search', 'go', 'panes', 'grid', 'tree', 'board', 'view'])
  })

  it('unter Windows mit dem Terminal am Ende', () => {
    expect(areaIds(overview('win32')).at(-1)).toBe('terminal')
    expect(
      overview('win32')
        .find(({ id }) => id === 'terminal')
        ?.rows.map(({ keys }) => keys)
    ).toEqual([['Ctrl+V'], ['Ctrl+C'], ['Ctrl+Shift+C'], ['Shift+Enter'], ['Shift+Ziehen'], ['Rechtsklick']])
  })

  it('unter Linux mit denselben Terminal-Tasten wie unter Windows', () => {
    expect(areaIds(overview('linux')).at(-1)).toBe('terminal')
    expect(rowsIn(overview('linux'), 'terminal')).toEqual(rowsIn(overview('win32'), 'terminal'))
    expect(rowOf(overview('linux'), 'terminal-right-click')?.action).toBe('Markierung kopieren, sonst einfügen')
    expect(rowOf(overview('linux', 'environment', en), 'terminal-right-click')).toMatchObject({
      action: 'Copy selection, otherwise paste',
      keys: ['Right-click']
    })
  })

  it('die Überschriften kommen aus dem Katalog der Sprache', () => {
    expect(overview('darwin', 'environment', en).map(({ title }) => title)).toEqual([
      'General',
      'Search',
      'Go',
      'Panes',
      'Grid',
      'Explorer and session tree',
      'Board',
      'View'
    ])
  })
})

describe('Übersicht der Tastenkürzel: System', () => {
  it('Tasten wie Menü und Tooltip: Cmd unter macOS, Ctrl sonst', () => {
    expect(keysOf(overview('darwin'), 'new-session')).toEqual(['Cmd+N'])
    expect(keysOf(overview('win32'), 'new-session')).toEqual(['Ctrl+N'])
    expect(keysOf(overview('darwin'), 'open-folder')).toEqual(['Cmd+O'])
    expect(keysOf(overview('linux'), 'open-folder')).toEqual(['Ctrl+Shift+O'])
    expect(keysOf(overview('darwin'), 'history-back')).toEqual(['Cmd+['])
    expect(keysOf(overview('win32'), 'history-back')).toEqual(['Alt+←'])
    expect(keysOf(overview('darwin'), 'go-paneUp')).toEqual(['Cmd+Alt+↑'])
  })

  it('Minimap beenden mit Cmd+Q nur unter macOS', () => {
    expect(keysOf(overview('darwin'), 'quit')).toEqual(['Cmd+Q'])
    expect(rowOf(overview('win32'), 'quit')).toBeUndefined()
    expect(rowOf(overview('linux'), 'quit')).toBeUndefined()
  })

  it('die Übersicht selbst: ? und Cmd+/ unter macOS, ? und F1 sonst', () => {
    expect(keysOf(overview('darwin'), 'key-overview')).toEqual(['?', 'Cmd+/'])
    expect(keysOf(overview('win32'), 'key-overview')).toEqual(['?', 'F1'])
    expect(rowOf(overview('linux'), 'key-overview')?.action).toBe('Tastenkürzel')
    // Eine Zeile aus zwei Befehlen: `?` der Oberfläche, das Kürzel im Menü Hilfe (hotkeys-anzeigen/04).
    expect(rowOf(overview('darwin'), 'key-overview')?.ids).toEqual(['key-overview-question-mark', 'key-overview'])
    expect(rowsIn(overview('linux', 'start'), 'general')).toContainEqual(expect.objectContaining({ keys: ['?', 'F1'] }))
  })

  it('Esc und Entf heißen wie in den übrigen Zeilen und in der Sprache', () => {
    expect(keysOf(overview('darwin'), 'document-selection-close')).toEqual(['Esc'])
    expect(keysOf(overview('win32', 'start'), 'recent-forget')).toEqual(['Entf'])
    expect(keysOf(overview('win32', 'start', en), 'recent-forget')).toEqual(['Delete'])
  })

  it('unter macOS heißt die Taste zum Entfernen ⌫: Dort wirkt die Rückschritt-Taste', () => {
    expect(keysOf(overview('darwin', 'start'), 'recent-forget')).toEqual(['⌫'])
    expect(keysOf(overview('darwin', 'start', en), 'recent-forget')).toEqual(['⌫'])
  })

  it('Namen von Tasten je Sprache, Pfeile als Zeichen', () => {
    expect(keysOf(overview('win32'), 'grid-first-last')).toEqual(['Pos1', 'Ende'])
    expect(keysOf(overview('win32', 'environment', en), 'grid-first-last')).toEqual(['Home', 'End'])
    expect(rowOf(overview('darwin'), 'grid-move')).toMatchObject({ keys: ['←', '↑', '→', '↓'], series: true })
    expect(rowOf(overview('darwin'), 'grid-open')).toMatchObject({ keys: ['Enter', 'Leertaste'], series: false })
  })
})

describe('Übersicht der Tastenkürzel: Fensterart', () => {
  it('auf der Startseite nur Allgemein, Suche und Ansicht', () => {
    for (const host of hosts) expect(areaIds(overview(host, 'start'))).toEqual(['general', 'search', 'view'])
  })

  it('auf der Startseite fehlen Befehle, die nur in einer Umgebung gehen', () => {
    const start = overview('win32', 'start')
    for (const id of ['new-session', 'new-session-dialog', 'new-terminal', 'save', 'file-search', 'sessions-search'])
      expect(rowOf(start, id), id).toBeUndefined()
    for (const id of ['open-folder', 'close-window', 'key-overview', 'recent-forget', 'app-search', 'zoom-in'])
      expect(rowOf(start, id), id).toBeDefined()
  })

  it('Mod+W schließt in einer Umgebung den Tab, auf der Startseite das Fenster (app-rahmen/98)', () => {
    expect(rowOf(overview('darwin'), 'close-window')).toBeUndefined()
    expect(rowOf(overview('darwin'), 'go-closeTab')).toMatchObject({ action: 'Tab schließen', keys: ['Cmd+W'] })
    expect(rowOf(overview('win32', 'start'), 'close-window')).toMatchObject({ keys: ['Ctrl+W'] })
    expect(rowOf(overview('win32', 'start'), 'go-closeTab')).toBeUndefined()
  })

  it('die Tabs unter „Gehe zu“, mit Strg+Bild ab/auf in derselben Zeile und Mod+1 bis 8 (app-rahmen/98)', () => {
    const win = overview('win32')
    expect(rowOf(win, 'go-nextTab')).toMatchObject({ keys: ['Ctrl+Tab', 'Ctrl+PageDown'] })
    expect(rowOf(win, 'go-nextTab')?.ids).toContain('tab-next-page')
    expect(rowOf(win, 'go-previousTab')).toMatchObject({ keys: ['Ctrl+Shift+Tab', 'Ctrl+PageUp'] })
    expect(rowOf(win, 'tab-number')).toMatchObject({ action: 'Tab 1 bis 8 zeigen', keys: ['Ctrl+1', 'Ctrl+8'] })
    expect(rowOf(overview('darwin'), 'go-lastTab')).toMatchObject({ keys: ['Cmd+9'] })
    expect(rowOf(overview('darwin'), 'go-newTab')).toMatchObject({ keys: ['Cmd+T'] })
    for (const id of ['go-nextTab', 'go-closeTab', 'go-moveTabLeft', 'go-moveTabRight', 'tab-number'])
      expect(
        rowsIn(win, 'go').some((row) => row.ids.includes(id)),
        id
      ).toBe(true)
  })

  it('„Aus der Liste entfernen“ gilt nur auf der Startseite', () => {
    expect(rowOf(overview('darwin', 'start'), 'recent-forget')?.where).toBe('Startseite, zuletzt geöffnet')
    expect(rowOf(overview('darwin'), 'recent-forget')).toBeUndefined()
  })
})

describe('Übersicht der Tastenkürzel: Sichtbarkeit', () => {
  const command = (fields: Partial<Command<AppMenuState>>): Command<AppMenuState> => ({
    title: () => 'Probe',
    keys: 'Mod+J',
    ...fields
  })

  it('ein Befehl mit visible false fehlt', () => {
    expect(commandApplies(command({ visible: () => false }), 'darwin', 'environment')).toBe(false)
    expect(commandApplies(command({ visible: ({ host }) => host === 'win32' }), 'win32', 'environment')).toBe(true)
    expect(commandApplies(command({ visible: ({ host }) => host === 'win32' }), 'darwin', 'environment')).toBe(false)
  })

  it('ein gerade gesperrter Befehl bleibt (ohne Claude Code); nur die Fensterart sperrt', () => {
    const withClaude = command({ enabled: ({ inEnvironment, claudeReady }) => inEnvironment && claudeReady })
    expect(commandApplies(withClaude, 'darwin', 'environment')).toBe(true)
    expect(commandApplies(withClaude, 'darwin', 'start')).toBe(false)
    expect(commandApplies(command({ enabled: ({ recording }) => recording }), 'darwin', 'environment')).toBe(true)
    expect(commandApplies(command({ enabled: ({ recording }) => !recording }), 'darwin', 'environment')).toBe(true)
  })

  it('„Neue Session“ steht auch dann in der Liste, wenn Claude Code fehlt', () => {
    expect(rowOf(overview('darwin'), 'new-session')?.action).toBe('Neue Session')
  })
})

describe('Übersicht der Tastenkürzel: Zeilen', () => {
  it('gleiche Aktion am gleichen Ort ist eine Zeile mit mehreren Tasten', () => {
    expect(rowOf(overview('darwin'), 'board-filter')).toMatchObject({
      ids: ['board-filter', 'board-search'],
      action: 'Tickets suchen',
      keys: ['/', 'Cmd+F']
    })
  })

  it('die drei Schnellstarts sind drei Zeilen: Jede Taste startet, was in ihrem Platz eingestellt ist', () => {
    const quick = ['provider-first', 'provider-second', 'provider-third'].map((id) => rowOf(overview('win32'), id))
    expect(quick.map((row) => [row?.ids, row?.action, row?.keys])).toEqual([
      [['provider-first'], 'Schnellstart 1', ['Ctrl+F6']],
      [['provider-second'], 'Schnellstart 2', ['Ctrl+F7']],
      [['provider-third'], 'Schnellstart 3', ['Ctrl+F8']]
    ])
    expect(rowOf(overview('darwin', 'environment', en), 'provider-second')?.action).toBe('Quick start 2')
  })

  it('der Ort steht als zweite Angabe, in beiden Sprachen', () => {
    expect(rowOf(overview('darwin'), 'pane-escape')).toMatchObject({
      action: 'Zurück ins Raster',
      where: 'Leseansicht, Vorschau',
      keys: ['Esc']
    })
    expect(rowOf(overview('darwin', 'environment', en), 'pane-escape')?.where).toBe('reading view, preview')
    expect(rowOf(overview('darwin'), 'new-session')?.where).toBeUndefined()
  })

  it('jede Zeile hat Aktion und Tasten, auf jedem System, in jeder Fensterart und Sprache', () => {
    for (const host of hosts)
      for (const window of windows)
        for (const language of ['de', 'en'] satisfies Language[])
          for (const row of rows(overview(host, window, messagesFor(language)))) {
            expect(row.action.trim(), row.ids[0]).not.toBe('')
            expect(row.keys.length, row.ids[0]).toBeGreaterThan(0)
            expect(row.where?.trim(), row.ids[0]).not.toBe('')
          }
  })

  it('keine Kennung steht zweimal in der Übersicht', () => {
    const ids = rows(overview('win32')).flatMap((row) => row.ids)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

/** Jede Gruppe des Registers: ein Objekt, dessen Einträge alle einen Titel als Funktion haben. */
const registerModules = import.meta.glob<Record<string, unknown>>('../../../src/shared/*commands.ts', { eager: true })
const isGroup = (value: unknown): value is Record<string, { keys?: unknown }> =>
  typeof value === 'object' &&
  value !== null &&
  Object.keys(value).length > 0 &&
  Object.values(value).every((entry) => typeof (entry as { title?: unknown } | null)?.title === 'function')

describe('Übersicht der Tastenkürzel: Vollständigkeit des Registers', () => {
  const keyed = new Map(
    Object.values(registerModules)
      .flatMap((module) => Object.values(module).filter(isGroup))
      .flatMap((group) => Object.entries(group))
      .flatMap(([id, { keys }]) => (keys === undefined ? [] : [[id, keys as KeySpec] as const]))
  )

  it('findet die Gruppen des Registers', () => {
    expect([...keyed.keys()]).toEqual(
      expect.arrayContaining(['new-session', 'app-search', 'git-commit', 'pane-split-right'])
    )
  })

  it('jeder Befehl mit Taste steht in der Übersicht oder ist mit Grund ausgelassen', () => {
    const shown = new Set(
      hosts.flatMap((host) => windows.flatMap((window) => rows(overview(host, window)))).flatMap((row) => row.ids)
    )
    for (const id of keyed.keys()) {
      const place = (commandPlaces as Record<string, { omit?: string } | undefined>)[id]
      expect(place, `${id} fehlt in commandPlaces (src/shared/key-overview.ts)`).toBeDefined()
      if (place?.omit === undefined) expect(shown.has(id), id).toBe(true)
    }
  })

  it('ein ausgelassener Befehl: seine Taste steht trotzdem in der Übersicht', () => {
    const omitted = [...keyed].filter(([id]) => (commandPlaces as Record<string, { omit?: string }>)[id]?.omit)
    expect(omitted.map(([id]) => id).sort()).toEqual([
      'epic-move-down',
      'epic-move-up',
      'pane-maximize',
      'pane-split-down',
      'pane-split-right',
      'session-open'
    ])
    for (const host of hosts) {
      const labels = new Set(rows(overview(host)).flatMap((row) => row.keys))
      for (const [id, keys] of omitted) expect(labels.has(overviewKeyLabel(keys, host, de)), id).toBe(true)
    }
  })
})

describe('Übersicht der Tastenkürzel: abgeschaltete Erweiterungen (erweiterungen/07)', () => {
  it('zeigt die Befehle einer abgeschalteten Erweiterung nicht, auch nicht ihre der Oberfläche', () => {
    const on = overview('darwin')
    expect(rowOf(on, 'system-monitor')).toBeDefined()
    expect(rowOf(on, 'inbox-search')).toBeDefined()

    const stopped = stoppedCommands(corePlugins, ['inbox', 'system-monitor'])
    const off = buildKeyOverview({ host: 'darwin', window: 'environment', m: de, stopped })
    expect(rowOf(off, 'system-monitor')).toBeUndefined()
    expect(rowOf(off, 'inbox-search')).toBeUndefined()
    expect(rowOf(off, 'go-inbox')).toBeUndefined()
    // Der Rest bleibt.
    expect(rows(off).length).toBeGreaterThan(rows(on).length - 4)
  })
})
