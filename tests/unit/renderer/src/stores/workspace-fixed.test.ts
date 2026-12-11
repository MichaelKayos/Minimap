import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'

const file = (path: string): Content => ({ kind: 'file', path })
const two = (right?: Content) => ({
  ...split(single('p1', file('eins')), 'p1', 'right', 'p2', right),
  fixed: true as const
})

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Feste Arbeitsanordnung füllen', () => {
  it('füllt einen freien Platz per Drop, Randzonen bleiben aus', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two())
    const drag = useDragStore()
    drag.dragging = 'file'
    expect(drag.zonesShown).toBe(false)
    drag.dropInto(view.activePane!, { path: 'zwei' })
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), file('zwei')])
  })

  it('fragt vor einem neuen Terminal in voller Anordnung und startet bei Abbruch nichts', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const before = view.layout
    const shells = useShellsStore()
    const dialogs = useDialogsStore()
    shells.openNew()
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    expect(shells.shells).toEqual([])
    dialogs.answerCapacity()
    await flushPromises()
    expect(view.layout).toBe(before)
    expect(shells.shells).toEqual([])
  })

  it('ersetzt nur den gewählten Platz oder erweitert erst nach ausdrücklicher Wahl', async () => {
    const view = useViewStore()
    await view.switchWorkspace(two(file('zwei')))
    const first = view.panes[0]!.id
    const shells = useShellsStore()
    const dialogs = useDialogsStore()
    shells.openNew()
    dialogs.answerCapacity({ mode: 'replace', pane: first })
    await flushPromises()
    expect(view.layout?.fixed).toBe(true)
    expect(view.contentOf(first)).toEqual({ kind: 'shell', shell: '1' })
    expect(view.panes[1]?.content).toEqual(file('zwei'))
    shells.openNew()
    dialogs.answerCapacity({ mode: 'expand' })
    await flushPromises()
    expect(view.layout?.fixed).toBeUndefined()
    expect(view.panes).toHaveLength(3)
    expect(shells.shells).toHaveLength(2)
  })

  it('prüft beide benötigten Plätze beim Start neben einem Detail', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two())
    await view.showDetail(file('detail'))
    const dialogs = useDialogsStore()
    const started = useNewSessionStore().startAt({ pane: view.activePane!, edge: 'right' })
    expect(dialogs.open?.kind).toBe('workspace-capacity')
    expect(api.newSession.start).not.toHaveBeenCalled()
    dialogs.answerCapacity()
    await started
    expect(view.detail?.content).toEqual(file('detail'))
    expect(view.arrangementPanes).toHaveLength(2)
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('lässt einen verspäteten Start im Hintergrund, wenn inzwischen die Ansicht gewechselt wurde', async () => {
    const api = fakeApi()
    const view = useViewStore()
    await view.switchWorkspace(two())
    const { promise, resolve } = Promise.withResolvers<{ ok: true; sessionId: ReturnType<typeof sid> }>()
    api.newSession.start.mockReturnValue(promise)
    const pending = useNewSessionStore().startInPane(view.activePane!)
    await view.switchWorkspace(two())
    resolve({ ok: true, sessionId: sid('neu') })
    await pending
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), undefined])
    expect(useTerminalsStore().openIds).toEqual(['neu'])
  })
})
