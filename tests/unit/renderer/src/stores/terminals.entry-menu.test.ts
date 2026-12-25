import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { sid } from '@tests/fakes/session-id'

// Das Rechtsklick-Menü eines Eintrags: „Neue Session mit Datei“, Einfügen und Daneben öffnen.

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi

let sessionPanes: ReturnType<typeof useSessionPanesStore>
let dialogs: ReturnType<typeof useDialogsStore>
let entryMenu: ReturnType<typeof useEntryMenuStore>
let mainView: ReturnType<typeof useViewStore>
let mainViewTabs: ReturnType<typeof useViewTabsStore>
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  sessionPanes = useSessionPanesStore()
  dialogs = useDialogsStore()
  entryMenu = useEntryMenuStore()
  mainView = useViewStore()
  mainViewTabs = useViewTabsStore()
})

describe('Neue Session mit Datei (session-templates/08 und 10)', () => {
  const one = (path: string, mention: string): { path: string; mention: string }[] => [{ path, mention }]

  it('bietet den Eintrag nur an, wenn es Dateien zu erwähnen gibt', () => {
    entryMenu.showEntryMenu('README.md', '@README.md', true, { sessionFiles: one('README.md', '@README.md') })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: 'README.md', newSession: true, newSessionFiles: 1 })
    )
    entryMenu.showEntryMenu('src', '@src', false, { sessionFiles: [] })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ path: 'src', newSession: false }))
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ newSessionFiles: expect.anything() })
    )
    // Die Kopfzeile der Vorschau sagt nichts dazu: dort kein Eintrag.
    entryMenu.showEntryMenu('README.md', '@README.md', false)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ newSession: false }))
  })

  it('öffnet mit der Wahl die Auswahl für die Datei des gezeigten Menüs, mit ihrer Erwähnung', () => {
    entryMenu.showEntryMenu('docs/a b.md', '@"docs/a b.md"', true, {
      sessionFiles: one('docs/a b.md', '@"docs/a b.md"')
    })
    entryMenu.entryNewSessionChosen('anderes.md')
    expect(dialogs.open).toBeUndefined()
    entryMenu.entryNewSessionChosen('docs/a b.md')
    expect(dialogs.open).toEqual({ kind: 'file-session', paths: ['docs/a b.md'], mention: '@"docs/a b.md"' })
    // Einmal gewählt, ist das Menü verbraucht.
    dialogs.close()
    entryMenu.entryNewSessionChosen('docs/a b.md')
    expect(dialogs.open).toBeUndefined()
  })

  it('nennt bei mehreren markierten Dateien deren Zahl und erwähnt alle, ohne die Ziele von „Löschen …“', () => {
    const files = [
      { path: 'a.md', mention: '@a.md' },
      { path: 'docs/b c.md', mention: '@"docs/b c.md"' }
    ]
    const targets = ['a.md', 'docs', 'docs/b c.md']
    entryMenu.showEntryMenu('a.md', '@a.md', true, { targets, sessionFiles: files })
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ newSession: true, newSessionFiles: 2 })
    )
    entryMenu.entryNewSessionChosen('a.md')
    expect(dialogs.open).toEqual({
      kind: 'file-session',
      paths: ['a.md', 'docs/b c.md'],
      mention: '@a.md @"docs/b c.md"'
    })

    // „Löschen …“ bekommt weiter die ganze Auswahl, Ordner eingeschlossen.
    entryMenu.showEntryMenu('a.md', '@a.md', true, { targets, sessionFiles: files })
    expect(entryMenu.entryMenuTargets('a.md')).toEqual(targets)
  })
})

describe('Rechtsklick-Menü eines Eintrags: Einfügen und Daneben öffnen', () => {
  /** Die Wahl im Menü, wie sie der Hauptprozess meldet. */
  const chosen = (listener: typeof api.explorer.onInsertChosen) => listener.mock.calls[0]![0] as (path: string) => void

  it('fügt beim Wählen nichts ein, wenn das Terminal inzwischen keine Eingaben mehr annimmt', async () => {
    entryMenu.follow()
    await sessionPanes.open(sid('a'))
    const insert = vi.fn()
    entryMenu.setInsertable(sid('a'), insert)
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(expect.objectContaining({ canInsert: true }))

    // Das Menü ist offen, währenddessen endet attach.
    entryMenu.clearInsertable(sid('a'), insert)
    chosen(api.explorer.onInsertChosen)('README.md')
    expect(insert).not.toHaveBeenCalled()

    // Mit bedienbarem Terminal fügt dieselbe Wahl die Erwähnung ein.
    entryMenu.setInsertable(sid('a'), insert)
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    chosen(api.explorer.onInsertChosen)('README.md')
    expect(insert).toHaveBeenCalledWith('@README.md ')
  })

  it('reicht „Rechts daneben öffnen“ und „Darunter öffnen“ durch: die Datei im neuen, aktiven Feld (app-rahmen/38)', async () => {
    entryMenu.follow()
    await sessionPanes.open(sid('a'))
    entryMenu.showEntryMenu('src', '@src', false)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: 'src', canOpenBeside: false })
    )
    entryMenu.showEntryMenu('README.md', '@README.md', true)
    expect(api.explorer.showMenu).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: 'README.md', canOpenBeside: true })
    )

    // Eine Wahl aus einem älteren Menü zählt nicht.
    const beside = api.explorer.onBesideChosen.mock.calls[0]![0] as (chosen: {
      path: string
      edge: 'right' | 'bottom'
    }) => void
    beside({ path: 'src', edge: 'right' })
    expect(mainView.isSplit).toBe(false)
    beside({ path: 'README.md', edge: 'right' })
    expect(mainView.layout?.root).toMatchObject({ direction: 'row' })
    expect(mainView.panes.map(({ content }) => content)).toEqual([
      { kind: 'session', id: 'a', reading: false },
      { kind: 'file', path: 'README.md' }
    ])
    expect(mainView.activeFile).toBe('README.md')
    // Darunter: unter dem aktiven Feld, der Datei.
    entryMenu.showEntryMenu('docs/b.md', '@docs/b.md', true)
    beside({ path: 'docs/b.md', edge: 'bottom' })
    expect(mainView.panes).toHaveLength(3)
    expect(mainView.layout?.root).toMatchObject({
      children: [{ kind: 'pane' }, { kind: 'split', direction: 'column' }]
    })
    expect(mainView.activeFile).toBe('docs/b.md')
  })

  // Verweise nach außen und Namen, die claude nicht richtig läse, haben keine Erwähnung (testing/42).
  it('sperrt Einfügen für einen Eintrag ohne Erwähnung, auch mit bedienbarem Terminal', async () => {
    entryMenu.follow()
    await sessionPanes.open(sid('a'))
    const insert = vi.fn()
    entryMenu.setInsertable(sid('a'), insert)
    entryMenu.showEntryMenu('nach-draussen.json', undefined, true)
    const shown = api.explorer.showMenu.mock.lastCall![0]
    expect(shown.canInsert).toBe(false)
    expect(shown).not.toHaveProperty('insertTitle')
    chosen(api.explorer.onInsertChosen)('nach-draussen.json')
    expect(insert).not.toHaveBeenCalled()
  })
})

describe('In neuem Tab öffnen (app-rahmen/92)', () => {
  it('öffnet die Datei des gezeigten Menüs in einem festen Tab; ein anderer Pfad tut nichts', async () => {
    entryMenu.follow()
    entryMenu.showEntryMenu('docs/plan.md', '@docs/plan.md', true)
    api.emit('explorer.newTabChosen', 'anderes.md')
    await vi.waitFor(() => expect(mainViewTabs.tabList).toHaveLength(1))
    api.emit('explorer.newTabChosen', 'docs/plan.md')
    await vi.waitFor(() => expect(mainViewTabs.tabList.map(({ kind }) => kind)).toEqual(['loose', 'kept']))
    expect(mainView.contentOf(mainView.activePane)).toEqual({ kind: 'file', path: 'docs/plan.md' })
  })
})
