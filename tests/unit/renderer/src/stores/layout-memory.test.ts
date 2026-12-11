/** Die Anordnung je Umgebung im Fenster: laden, behalten, melden (app-rahmen/43). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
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
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toMatchObject({ active: 1, root: { shares: [40, 60] } })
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
    fakeApi().answer(shell.kept, () => [{ shellId: '2', shell: 'zsh', folder: '/u', ended: false }])
    useSessionsStore().sessions = []
    const view = useViewStore()
    void useLayoutMemoryStore().follow()
    await flushPromises()
    expect(view.arrangementPanes.map(({ content }) => content)).toEqual([{ kind: 'shell', shell: '2' }])
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toEqual({
      root: { kind: 'pane', content: { kind: 'shell', shell: '2' } },
      active: 0
    })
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
