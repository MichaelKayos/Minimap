/** Die Anordnung je Umgebung im Fenster: laden, behalten, melden (app-rahmen/43). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useLayoutMemoryStore } from '../../../../../src/renderer/src/stores/layout-memory'
import { useSessionsStore } from '../../../../../src/renderer/src/stores/sessions'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import type { StoredLayout } from '../../../../../src/shared/contract/stored-layout'
import { openView, session } from '../../../builders'
import { fakeApi } from '../../../api-module'

const remembered: StoredLayout = {
  root: {
    kind: 'split',
    direction: 'row',
    children: [
      { kind: 'pane', content: { kind: 'file', path: 'notiz.md' } },
      { kind: 'pane', content: { kind: 'session', id: 'a', reading: false } }
    ],
    shares: [40, 60]
  },
  active: 1
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('Anordnung je Umgebung (app-rahmen/43)', () => {
  it('lädt die gemerkte Anordnung hinter das Raster, erst wenn die Sessions da sind, und schreibt vorher nichts', async () => {
    fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: [] })
    const view = useViewStore()
    useLayoutMemoryStore().follow()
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
    expect(view.sessionsInArrangement.has('a')).toBe(true)
    // Geschrieben wird nur, was sich gegenüber der Datei geändert hat: hier die Leseansicht.
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    expect(fakeApi().app.setLayout.mock.lastCall?.[0]).toMatchObject({ active: 1, root: { shares: [40, 60] } })
  })

  it('„Anordnung öffnen“ bringt sie unverändert zurück, mit dem zuletzt aktiven Feld; ohne Vergrößern', async () => {
    fakeApi().app.layout.mockResolvedValue({ layout: remembered, missing: [] })
    useSessionsStore().sessions = [session({ id: 'a', location: 'background' })]
    const view = useViewStore()
    useLayoutMemoryStore().follow()
    await flushPromises()
    const kept = view.parked
    view.unpark()
    expect(view.layout).toBe(kept)
    expect(view.activeTerminal).toBe('a')
    expect(view.parked).toBeUndefined()
  })

  it('lässt eine Anordnung stehen, die der Nutzer vor dem Laden schon hat, und meldet sie', async () => {
    let answer: (value: { layout: StoredLayout; missing: string[] }) => void = () => {}
    fakeApi().app.layout.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    useSessionsStore().sessions = []
    const view = useViewStore()
    useLayoutMemoryStore().follow()
    view.set(openView({ kind: 'file', path: 'neu.md' }))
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
    useLayoutMemoryStore().follow()
    await flushPromises()
    expect(fakeApi().app.setLayout).not.toHaveBeenCalled()
    view.set(openView({ kind: 'file', path: 'a.md' }, { side: 'right', content: { kind: 'file', path: 'b.md' } }))
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    view.toggleMaximized()
    view.park()
    await flushPromises()
    expect(view.maximized).toBeUndefined()
    expect(fakeApi().app.setLayout).toHaveBeenCalledTimes(1)
    view.unpark()
    view.dispatch({ type: 'close', pane: 'p2' })
    view.dispatch({ type: 'leave' })
    await flushPromises()
    expect(fakeApi().app.setLayout).toHaveBeenLastCalledWith(null)
  })
})
