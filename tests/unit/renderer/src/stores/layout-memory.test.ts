/** Die Tabs je Umgebung im Fenster: laden, behalten, melden (app-rahmen/43, 95); hier ein alter Eintrag mit einer Anordnung. */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportError } from '@src/renderer/src/errors/report-error'
import type { Layout } from '@src/renderer/src/frame/layout'
import { useLayoutMemoryStore } from '@src/renderer/src/stores/layout-memory'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { shell } from '@src/shared/contract/shell'
import { MAX_STORED_PANES, type StoredLayout } from '@src/shared/contract/stored-layout'
import { behindGrid, legacyEntry, openView, session } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { sid } from '@tests/fakes/session-id'
import { tid } from '@tests/fakes/terminal-id'
import { rememberedTabs, type StoredTabs } from '@src/shared/contract/stored-tabs'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const remembered: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'row',
    children: [
      { kind: 'pane', content: { kind: 'file', path: 'notiz.md' } },
      { kind: 'pane', content: { kind: 'session', id: sid('a'), reading: false } }
    ],
    shares: [40, 60]
  },
  active: 1
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(reportError).mockClear()
  fakeApi().app.setLayout.mockResolvedValue('stored')
})

describe('Anordnung je Umgebung (app-rahmen/43)', () => {
  it('lädt die gemerkte Anordnung hinter das Raster, erst wenn die Sessions da sind, und schreibt vorher nichts', async () => {
    fakeApi().app.layout.mockResolvedValue(legacyEntry(remembered, []))
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(view.arrangement).toBeUndefined()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()

    useSessionsStore().sessions = [session({ id: 'a', location: 'nowhere', status: 'ended' })]
    await flushPromises()
    // Das Raster bleibt vorn; die beendete Session steht als Leseansicht im Feld.
    expect(view.view.kind).toBe('grid')
    expect(viewPanes.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'notiz.md' },
      { kind: 'session', id: 'a', reading: true }
    ])
    expect(viewPanes.sessionsInArrangement.has(sid('a'))).toBe(true)
    // Geschrieben wird nur, was sich gegenüber der Datei geändert hat: hier die Leseansicht.
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toMatchObject({
      layout: { tabs: [{ kind: 'loose' }, { kind: 'workspace', layout: { active: 1, root: { shares: [40, 60] } } }] },
      ifStored: rememberedTabs(remembered)!.tabs
    })
  })

  it('nach dem Neuladen kommt das Feld einer Shell zurück, die das Fenster noch hat; das einer anderen fällt weg (terminal/48)', async () => {
    const withShells: StoredLayout = {
      root: {
        kind: 'split',
        direction: 'row',
        children: [
          { kind: 'pane', content: { kind: 'shell', shell: '2' } },
          { kind: 'pane', content: { kind: 'shell', shell: '5' } }
        ],
        shares: [50, 50]
      },
      active: 0
    }
    fakeApi().app.layout.mockResolvedValue(legacyEntry(withShells, []))
    fakeApi().answer(shell.kept, () => [{ shellId: '2', terminalId: tid(2), shell: 'zsh', folder: '/u', ended: false }])
    useSessionsStore().sessions = []
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(useViewPanesStore().arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'shell', shell: '2' }])
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it.each(['Fehler', 'Kaltstart'])(
    'hält die Anordnung mit einer nicht bestätigten Shell bei %s in der Datei',
    async (how) => {
      const layout: StoredLayout = { root: { kind: 'pane', content: { kind: 'shell', shell: '5' } }, active: 0 }
      fakeApi().app.layout.mockResolvedValue(legacyEntry(layout))
      if (how === 'Fehler') fakeApi().shell.kept.mockRejectedValue(new Error('keine Antwort'))
      else fakeApi().shell.kept.mockResolvedValue([])
      useSessionsStore().sessions = []
      const view = useViewStore()
      void useLayoutMemoryStore().follow()
      await flushPromises()

      expect(view.arrangement).toBeUndefined()
      expect(fakeApi().shell.open).not.toHaveBeenCalled()
      expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    }
  )

  it('speichert nach einer fehlgeschlagenen Layout-Ladeanfrage keinen Ersatz', async () => {
    fakeApi().app.layout.mockRejectedValue(new Error('Datei ist nicht lesbar'))
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()

    void view.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'neu.md' }) })
    await flushPromises()

    expect(view.activeFile).toBe('neu.md')
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'leert einen vollständigen Dateistand erst nach einer bewussten Änderung (%s)',
    async (explicit) => {
      fakeApi().app.layout.mockResolvedValue(legacyEntry(remembered, ['notiz.md']))
      useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
      const view = useViewStore()
      void useLayoutMemoryStore().follow()
      await flushPromises()
      expect(useViewPanesStore().arrangementPanes).toHaveLength(1)
      await useViewTabsStore().showWorkspace()
      await flushPromises()
      expect(fakeApi().app.setLayout).not.toHaveBeenCalled()

      // Das letzte Feld schließen leert den Workspace-Tab; Verlassen ließe ihn stehen (app-rahmen/92).
      await view.navigate({ type: 'close-pane', pane: view.activePane! }, { ask: explicit })
      await flushPromises()

      // Der Workspace-Tab bleibt mit einem leeren Feld stehen; erst die bewusste Änderung ersetzt den Dateistand.
      const emptied = behindGrid({ root: { kind: 'pane' }, active: 0 }, 1)
      expect(fakeApi().app.setLayout.mock.calls).toEqual(explicit ? [[emptied]] : [])
    }
  )

  it('wiederholt einen gleich aussehenden Stand nach einem Schreibfehler', async () => {
    fakeApi().app.layout.mockResolvedValue(null)
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    // Was wiederhergestellt wird, kommt in den Workspace-Tab vorn (app-rahmen/92).
    await useViewTabsStore().showWorkspace()
    await flushPromises()
    fakeApi().app.setLayout.mockClear()
    fakeApi().app.setLayout.mockResolvedValueOnce('failed')
    const change = () => view.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'neu.md' }) })
    await change()
    await flushPromises()
    await change()
    await flushPromises()

    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(2)
    expect(fakeApi().app.setLayout.mock.calls[0]).toEqual(fakeApi().app.setLayout.mock.calls[1])
  })

  it('eine verspätete Bestätigung ersetzt die Bestätigung der neueren Anordnung nicht', async () => {
    fakeApi().app.layout.mockResolvedValue(null)
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    await useViewTabsStore().showWorkspace()
    await flushPromises()
    fakeApi().app.setLayout.mockClear()
    let confirmOld!: (result: 'stored') => void
    fakeApi().app.setLayout.mockReturnValueOnce(new Promise((resolve) => (confirmOld = resolve)))
    const select = (path: string) => view.navigate({ type: 'restore', view: openView({ kind: 'file', path }) })
    await select('alt.md')
    await flushPromises()
    await select('neu.md')
    await flushPromises()
    confirmOld('stored')
    await flushPromises()
    await select('neu.md')
    await flushPromises()

    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(2)
  })

  it('wiederholt die ursprüngliche Anordnung, wenn nur die zwischenzeitliche gespeichert wurde', async () => {
    const original: StoredLayout = { root: { kind: 'pane', content: { kind: 'file', path: 'a.md' } }, active: 0 }
    const { layout, setLayout } = fakeApi().app
    layout.mockResolvedValue(legacyEntry(original, []))
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    // Der alte Eintrag wird beim Laden in der neuen Fassung geschrieben, der Workspace-Tab vorn danach auch.
    await useViewTabsStore().showWorkspace()
    await flushPromises()
    expect(setLayout).toHaveBeenLastCalledWith(behindGrid(original, 1))
    setLayout.mockClear()
    let confirmChange!: (result: 'stored') => void
    let refuseOriginal!: (result: 'failed') => void
    setLayout
      .mockReturnValueOnce(new Promise((resolve) => (confirmChange = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (refuseOriginal = resolve)))

    const select = (path: string) => view.navigate({ type: 'restore', view: openView({ kind: 'file', path }) })
    await select('b.md')
    await flushPromises()
    await select('a.md')
    await flushPromises()
    expect(setLayout).toHaveBeenCalledTimes(2)

    confirmChange('stored')
    await flushPromises()
    refuseOriginal('failed')
    await flushPromises()
    await select('a.md')
    await flushPromises()

    expect(setLayout).toHaveBeenCalledTimes(3)
    expect(setLayout).toHaveBeenLastCalledWith(behindGrid(original, 1))
  })

  it('bietet nach dem Ende des Scopes keine verspätet geladene Anordnung an', async () => {
    const view = useViewStore()
    const scope = effectScope()
    fakeApi().app.layout.mockResolvedValue(legacyEntry(remembered, []))
    const memory = useLayoutMemoryStore()
    void scope.run(() => memory.follow())
    await flushPromises()
    scope.stop()
    useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
    await flushPromises()

    expect(view.arrangement).toBeUndefined()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it('„Workspace öffnen“ bringt sie unverändert zurück, mit dem zuletzt aktiven Feld; ohne Vergrößern', async () => {
    fakeApi().app.layout.mockResolvedValue(legacyEntry(remembered, []))
    useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
    const view = useViewStore()
    const viewTabs = useViewTabsStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    const kept = view.arrangement
    void viewTabs.showWorkspace()
    expect(view.layout).toBe(kept)
    expect(view.activeTerminal).toBe('a')
    expect(viewTabs.frontTab?.kind).toBe('workspace')
  })

  it('was der Nutzer vor dem Laden geöffnet hat, bleibt vorn; die gemerkten Tabs kommen dahinter, und es wird gemeldet', async () => {
    let answer: (value: ReturnType<typeof legacyEntry>) => void = () => {}
    fakeApi().app.layout.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    useSessionsStore().sessions = []
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    void useViewTabsStore().showWorkspace()
    void view.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'neu.md' }) })
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    answer(legacyEntry(remembered))
    await flushPromises()
    expect(view.activeFile).toBe('neu.md')
    // Die unbekannte Session fällt weg, die Datei bleibt im zweiten Workspace-Tab; ein zweiter loser Tab kommt nicht.
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith({
      version: 2,
      tabs: [
        { kind: 'loose', view: { kind: 'page', page: { kind: 'grid' } } },
        {
          kind: 'workspace',
          layout: { root: { kind: 'pane', content: { kind: 'file', path: 'neu.md' } }, active: 0 },
          number: 1
        },
        {
          kind: 'workspace',
          layout: { root: { kind: 'pane', content: { kind: 'file', path: 'notiz.md' } }, active: 0 },
          number: 2
        }
      ],
      front: 1,
      workspace: 1
    })
  })

  it('merkt jede Änderung, auch hinter dem Raster; das Vergrößern nicht; ohne Inhalt bleibt ein leeres Feld', async () => {
    fakeApi().app.layout.mockResolvedValue(null)
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    const viewTabs = useViewTabsStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    await viewTabs.showWorkspace()
    void view.navigate({
      type: 'restore',
      view: openView({ kind: 'file', path: 'a.md' }, { side: 'right', content: { kind: 'file', path: 'b.md' } })
    })
    await flushPromises()
    const twoFiles = fakeApi().app.setLayout.mock.lastCall?.[0]
    expect(twoFiles).toMatchObject({ front: 1, tabs: [{}, { layout: { root: { kind: 'split' } } }] })
    const calls = fakeApi().app.setLayout.mock.calls.length
    viewPanes.toggleMaximized()
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(calls)
    void view.navigate({ type: 'grid' })
    await flushPromises()
    expect(viewPanes.maximized).toBeUndefined()
    // Das Raster vorn ist ein anderer vorderer Tab, mehr nicht.
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith({ ...(twoFiles as object), front: 0 })
    void viewTabs.showWorkspace()
    void view.navigate({ type: 'close', pane: view.panes[1]!.id })
    void view.navigate({ type: 'close-pane', pane: view.panes[0]!.id })
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith(behindGrid({ root: { kind: 'pane' }, active: 0 }, 1))
  })

  it('passt eine Anordnung nicht mehr in die Datei, bleibt die gemerkte und die App meldet es einmal', async () => {
    fakeApi().app.layout.mockResolvedValue(null)
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    const columns = (count: number): Layout => ({
      root: {
        kind: 'split',
        direction: 'row',
        children: Array.from({ length: count }, (_none, at) => ({
          kind: 'pane' as const,
          id: `p${at + 1}`,
          content: { kind: 'file' as const, path: `f${at}.md` }
        })),
        shares: Array.from({ length: count }, () => 100 / count)
      },
      active: 'p1'
    })
    void view.navigate({ type: 'arrange', layout: columns(MAX_STORED_PANES + 1) })
    await flushPromises()
    void view.navigate({ type: 'activate', pane: 'p2' })
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    expect(reportError).toHaveBeenCalledTimes(1)
  })
})
describe('Tabs je Ordner (app-rahmen/95)', () => {
  const saved = '8f0d2c64-3b7e-4c1a-9a55-2f6c1e0b7d11'
  const three: StoredTabs = {
    version: 2,
    tabs: [
      { kind: 'kept', view: { kind: 'page', page: { kind: 'archive' } } },
      { kind: 'workspace', layout: remembered, number: 2 },
      {
        kind: 'loose',
        view: { kind: 'layout', layout: { root: { kind: 'pane', content: { kind: 'file', path: 'b.md' } }, active: 0 } }
      }
    ],
    front: 1,
    workspace: 1
  }

  it('stellt alle Tabs her, vorn der Workspace-Tab mit dem zweiten Feld aktiv, und startet nichts', async () => {
    fakeApi().app.layout.mockResolvedValue({ tabs: three, missing: [] })
    useSessionsStore().sessions = [session({ id: 'a', location: 'nowhere', status: 'ended' })]
    const view = useViewStore()
    const viewTabs = useViewTabsStore()
    await useLayoutMemoryStore().follow()
    await flushPromises()

    expect(viewTabs.tabs.list.map(({ kind, number }) => [kind, number])).toEqual([
      ['kept', undefined],
      ['workspace', 2],
      ['loose', undefined]
    ])
    expect(viewTabs.frontTab?.kind).toBe('workspace')
    expect(view.panes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'notiz.md' },
      { kind: 'session', id: 'a', reading: true }
    ])
    expect(view.activePane).toBe(view.panes[1]!.id)
    expect(fakeApi().sessions.resume).not.toHaveBeenCalled()
    expect(fakeApi().shell.open).not.toHaveBeenCalled()
    // Bis auf die Leseansicht der beendeten Session ist es derselbe Stand.
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toMatchObject({
      ifStored: three,
      layout: { front: 1, workspace: 1 }
    })
  })

  it('ein unveränderter Stand wird nicht neu geschrieben; ein gespeicherter Workspace-Tab zeigt, was er zeigte', async () => {
    const shown: StoredLayout = {
      root: { kind: 'pane', content: { kind: 'file', path: 's.md' } },
      active: 0,
      durable: true
    }
    const withSaved: StoredTabs = {
      version: 2,
      tabs: [...three.tabs.slice(0, 1), { kind: 'saved', workspace: saved, layout: shown }],
      front: 1,
      workspace: 1
    }
    fakeApi().app.layout.mockResolvedValue({ tabs: withSaved, missing: [] })
    const view = useViewStore()
    const library: Record<string, StoredLayout> = {
      [saved]: {
        root: { kind: 'pane', content: { kind: 'file', path: 's.md' } },
        active: 0,
        durable: true
      } as StoredLayout
    }
    await useLayoutMemoryStore().follow({
      ready: Promise.resolve(),
      saved: async (id) => (library[id] ? { layout: library[id], resolve: (content) => content } : undefined),
      active: () => null
    })
    await flushPromises()

    expect(useViewTabsStore().frontTab).toMatchObject({ kind: 'workspace', workspaceId: saved })
    expect(view.activeFile).toBe('s.md')
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it('ein alter Eintrag bekommt den zuletzt aktiven gespeicherten Workspace als Tab dahinter (offen aus app-rahmen/93)', async () => {
    fakeApi().app.layout.mockResolvedValue(
      legacyEntry({ root: { kind: 'pane', content: { kind: 'file', path: 'u.md' } }, active: 0 })
    )
    const view = useViewStore()
    await useLayoutMemoryStore().follow({
      ready: Promise.resolve(),
      saved: async () => ({
        layout: { root: { kind: 'pane', content: { kind: 'file', path: 's.md' } }, active: 0 },
        resolve: (content) => content
      }),
      active: () => saved
    })
    await flushPromises()

    expect(view.view.kind).toBe('grid')
    expect(useViewTabsStore().tabs.list.map(({ kind, workspaceId }) => [kind, workspaceId])).toEqual([
      ['loose', undefined],
      ['workspace', undefined],
      ['workspace', saved]
    ])
    // Gemerkt werden alle Tabs; der gespeicherte nur als Verweis auf die Bibliothek.
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toMatchObject({
      layout: { tabs: [{ kind: 'loose' }, { kind: 'workspace' }, { kind: 'saved', workspace: saved }], workspace: 2 }
    })
  })
})

it('wartet bei schneller nativer Übersicht mit dem Wiederherstellen auf die Terminal-Liste', async () => {
  const api = fakeApi()
  const agent = session({ id: 'aa34714f-80e9-4cec-9f7b-8c5c6e48b71e', kind: 'native', location: 'app', status: 'free' })
  const terminal = session({ id: 'a', location: 'background' })
  const layout: StoredLayout = {
    root: {
      kind: 'split',
      direction: 'row',
      shares: [50, 50],
      children: [
        { kind: 'pane', content: { kind: 'session', id: agent.id, reading: true } },
        { kind: 'pane', content: { kind: 'session', id: terminal.id, reading: false } }
      ]
    },
    active: 0
  }
  api.app.layout.mockResolvedValue(legacyEntry(layout))
  api.native.overview.mockResolvedValue({ revision: 1, sessions: [agent] })
  let finish!: () => void
  api.sessions.list.mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ revision: 1, sessions: [terminal] })
    })
  )
  const store = useSessionsStore()
  const view = useViewStore()
  store.follow()
  const restored = useLayoutMemoryStore().follow()
  await flushPromises()
  expect(store.sessions).toEqual([agent])
  expect(view.arrangement).toBeUndefined()
  finish()
  await restored
  expect(useViewPanesStore().arrangementPanes.map((pane) => pane.content)).toEqual([
    { kind: 'session', id: agent.id, reading: true },
    { kind: 'session', id: terminal.id, reading: false }
  ])
})
