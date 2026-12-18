/** Die Anordnung je Umgebung im Fenster: laden, behalten, melden (app-rahmen/43). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportError } from '@src/renderer/src/errors/report-error'
import type { Layout } from '@src/renderer/src/frame/layout'
import { useLayoutMemoryStore } from '@src/renderer/src/stores/layout-memory'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { shell } from '@src/shared/contract/shell'
import { MAX_STORED_PANES, type StoredLayout } from '@src/shared/contract/stored-layout'
import { openView, session } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { sid } from '@tests/fakes/session-id'
import { tid } from '@tests/fakes/terminal-id'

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
    fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: [] })
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(view.parked).toBeUndefined()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()

    useSessionsStore().sessions = [session({ id: 'a', location: 'nowhere', status: 'ended' })]
    await flushPromises()
    // Das Raster bleibt vorn; die beendete Session steht als Leseansicht im Feld.
    expect(view.view.kind).toBe('grid')
    expect(view.arrangementPanes.map(({ content }) => content)).toEqual([
      { kind: 'file', path: 'notiz.md' },
      { kind: 'session', id: 'a', reading: true }
    ])
    expect(view.sessionsInArrangement.has(sid('a'))).toBe(true)
    // Geschrieben wird nur, was sich gegenüber der Datei geändert hat: hier die Leseansicht.
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toMatchObject({
      layout: { active: 1, root: { shares: [40, 60] } },
      ifStored: remembered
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
    fakeApi().app.layout.mockResolvedValue({ layout: withShells, missing: [] })
    fakeApi().answer(shell.kept, () => [{ shellId: '2', terminalId: tid(2), shell: 'zsh', folder: '/u', ended: false }])
    useSessionsStore().sessions = []
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(view.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'shell', shell: '2' }])
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it.each(['Fehler', 'Kaltstart'])(
    'hält die Anordnung mit einer nicht bestätigten Shell bei %s in der Datei',
    async (how) => {
      const layout: StoredLayout = { root: { kind: 'pane', content: { kind: 'shell', shell: '5' } }, active: 0 }
      fakeApi().app.layout.mockResolvedValue({ layout, missing: [] })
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
      fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: ['notiz.md'] })
      useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
      const view = useViewStore()
      void useLayoutMemoryStore().follow()
      await flushPromises()
      expect(view.arrangementPanes).toHaveLength(1)
      await view.unpark()
      await flushPromises()
      expect(fakeApi().app.setLayout).not.toHaveBeenCalled()

      await view.navigate({ type: 'leave' }, { ask: explicit })
      await flushPromises()

      expect(fakeApi().app.setLayout.mock.calls).toEqual(explicit ? [[null]] : [])
    }
  )

  it('wiederholt einen gleich aussehenden Stand nach einem Schreibfehler', async () => {
    fakeApi().app.layout.mockResolvedValue(null)
    fakeApi().app.setLayout.mockResolvedValueOnce('failed')
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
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
    let confirmOld!: (result: 'stored') => void
    fakeApi().app.setLayout.mockReturnValueOnce(new Promise((resolve) => (confirmOld = resolve)))
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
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
    layout.mockResolvedValue({ layout: original, missing: [] })
    let confirmChange!: (result: 'stored') => void
    let refuseOriginal!: (result: 'failed') => void
    setLayout
      .mockReturnValueOnce(new Promise((resolve) => (confirmChange = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (refuseOriginal = resolve)))
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(setLayout).not.toHaveBeenCalled()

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
    expect(setLayout).toHaveBeenLastCalledWith(original)
  })

  it('bietet nach dem Ende des Scopes keine verspätet geladene Anordnung an', async () => {
    const view = useViewStore()
    const scope = effectScope()
    fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: [] })
    const memory = useLayoutMemoryStore()
    void scope.run(() => memory.follow())
    await flushPromises()
    scope.stop()
    useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
    await flushPromises()

    expect(view.parked).toBeUndefined()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
  })

  it('„Workspace öffnen“ bringt sie unverändert zurück, mit dem zuletzt aktiven Feld; ohne Vergrößern', async () => {
    fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: [] })
    useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    const kept = view.parked
    void view.unpark()
    expect(view.layout).toBe(kept)
    expect(view.activeTerminal).toBe('a')
    expect(view.parked).toBeUndefined()
  })

  it('lässt eine Anordnung stehen, die der Nutzer vor dem Laden schon hat, und meldet sie', async () => {
    let answer: (value: { layout: StoredLayout; missing: string[] }) => void = () => {}
    fakeApi().app.layout.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    useSessionsStore().sessions = []
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    void view.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'neu.md' }) })
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    answer({ layout: remembered, missing: [] })
    await flushPromises()
    expect(view.activeFile).toBe('neu.md')
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith({
      root: { kind: 'pane', content: { kind: 'file', path: 'neu.md' } },
      active: 0
    })
  })

  it('merkt jede Änderung, auch hinter dem Raster; das Vergrößern nicht; ohne Felder null', async () => {
    fakeApi().app.layout.mockResolvedValue(null)
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    void view.navigate({
      type: 'restore',
      view: openView({ kind: 'file', path: 'a.md' }, { side: 'right', content: { kind: 'file', path: 'b.md' } })
    })
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    view.toggleMaximized()
    void view.park()
    await flushPromises()
    expect(view.maximized).toBeUndefined()
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    void view.unpark()
    void view.navigate({ type: 'close', pane: 'p2' })
    void view.navigate({ type: 'leave' })
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith(null)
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
  api.app.layout.mockResolvedValue({ layout, missing: [] })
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
  expect(view.parked).toBeUndefined()
  finish()
  await restored
  expect(view.arrangementPanes.map((pane) => pane.content)).toEqual([
    { kind: 'session', id: agent.id, reading: true },
    { kind: 'session', id: terminal.id, reading: false }
  ])
})
