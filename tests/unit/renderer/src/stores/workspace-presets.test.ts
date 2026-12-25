import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { session } from '../../../builders'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sid } from '@tests/fakes/session-id'

const file = (path: string): Content => ({ kind: 'file', path })
/** Eine angewandte Vorlage mit zwei Plätzen: dauerhafte Plätze, aber keine Grenze für die Zahl der Felder. */
const preset = (right?: Content) => ({
  ...split(single('p1', file('eins')), 'p1', 'right', 'p2', right),
  durable: true as const
})

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('Angewandte Vorlage ohne Feldgrenze', () => {
  it('füllt einen freien Platz per Drop und zeigt die Randzonen wie überall', async () => {
    const view = useViewStore()
    await view.switchWorkspace(preset())
    const drag = useDragStore()
    drag.dragging = 'file'
    expect(drag.zonesShown).toBe(true)
    drag.dropInto(view.activePane!, { path: 'zwei' })
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), file('zwei')])
  })

  it('füllt beim Öffnen zuerst einen freien Platz, statt zu teilen', async () => {
    const view = useViewStore()
    const viewOpen = useViewOpenStore()
    await view.switchWorkspace({ ...preset(), active: 'p1' })
    await viewOpen.open(file('zwei'))
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins'), file('zwei')])
    expect(view.activeFile).toBe('zwei')
  })

  it('öffnet in einer vollen Vorlage ein neues Feld, ohne zu fragen', async () => {
    const view = useViewStore()
    await view.switchWorkspace(preset(file('zwei')))
    const shells = useShellsStore()
    shells.openNew()
    await flushPromises()
    expect(useDialogsStore().open).toBeUndefined()
    expect(shells.shells).toHaveLength(1)
    expect(view.panes).toHaveLength(3)
    expect(view.panes[2]?.content).toEqual({ kind: 'shell', shell: shells.shells[0]!.id })
  })

  it('teilt ein Feld der Vorlage über das Menü', async () => {
    const view = useViewStore()
    const viewPanes = useViewPanesStore()
    await view.switchWorkspace(preset(file('zwei')))
    viewPanes.splitPane('bottom', 'p1')
    await flushPromises()
    expect(view.panes).toHaveLength(3)
    expect(view.layout?.durable).toBe(true)
  })
})

describe('Verschwundene Leseansicht im Workspace (app-rahmen/59)', () => {
  const reading: Content = { kind: 'session', id: sid('review'), reading: true }

  async function afterDisappearance(durable: boolean) {
    const view = useViewStore()
    const terminals = useTerminalsStore()
    terminals.syncWithSessions([session({ id: 'review', location: 'nowhere' })])
    const layout = split(single('p1', file('eins')), 'p1', 'right', 'p2', reading)
    await view.switchWorkspace(durable ? { ...layout, durable: true } : layout)
    const pane = view.activePane!
    expect(view.activeReading).toBe(sid('review'))

    terminals.syncWithSessions([])
    await flushPromises()
    return { view, pane }
  }

  it('behält den Verweis und lässt denselben freien Platz erneut füllen', async () => {
    const { view, pane } = await afterDisappearance(true)
    expect(view.panes).toHaveLength(2)
    expect(view.panes[1]).toEqual({ kind: 'pane', id: pane, unresolved: reading })
    expect(view.activeReading).toBeUndefined()
    expect(fakeApi().terminal.attach).not.toHaveBeenCalled()

    await useViewPanesStore().fillPane(pane, file('review.md'))
    expect(view.panes[1]).toEqual({ kind: 'pane', id: pane, content: file('review.md') })
  })

  it('schließt das bisherige Feld in der freien unbenannten Anordnung', async () => {
    const { view } = await afterDisappearance(false)
    expect(view.panes.map(({ content }) => content)).toEqual([file('eins')])
  })
})
