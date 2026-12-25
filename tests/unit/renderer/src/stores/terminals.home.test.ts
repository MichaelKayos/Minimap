import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { Content } from '@src/renderer/src/frame/layout'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { sid } from '@tests/fakes/session-id'

/** Ein Zuhause über alle Tabs (app-rahmen/94): Ziehen in eine Randzone und das andere Fenster. */

const file = (path: string): Content => ({ kind: 'file', path })
const terminal: Content = { kind: 'session', id: sid('s'), reading: false }

let api: FakeApi
let drag: ReturnType<typeof useDragStore>
let terminals: ReturnType<typeof useTerminalsStore>
let sessionPanes: ReturnType<typeof useSessionPanesStore>
let view: ReturnType<typeof useViewStore>
let viewTabs: ReturnType<typeof useViewTabsStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
beforeEach(() => {
  api = fakeApi()
  vi.clearAllMocks()
  api.terminal.showElsewhere.mockResolvedValue({ permit: 1 })
  api.terminal.focusElsewhere.mockResolvedValue(true)
  setActivePinia(createPinia())
  drag = useDragStore()
  terminals = useTerminalsStore()
  sessionPanes = useSessionPanesStore()
  view = useViewStore()
  viewTabs = useViewTabsStore()
  viewOpen = useViewOpenStore()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Ein Workspace-Tab mit Datei und Terminal hinter einem zweiten, leeren Workspace-Tab vorn. */
async function homeBehind(): Promise<number> {
  await viewTabs.showWorkspace()
  await viewOpen.open(file('a.md'))
  await viewOpen.open(terminal)
  const behind = viewTabs.frontTab!.id
  await viewTabs.newWorkspaceTab()
  return behind
}

function dragStarted(path?: string): void {
  vi.useFakeTimers()
  if (path === undefined) drag.contentDragStarted({ sessionId: sid('s') })
  else drag.fileDragStarted(path)
  vi.advanceTimersByTime(1)
}

describe('Ziehen in eine Randzone', () => {
  it('ist aus für eine Datei oder Session, die in einem anderen Tab steht; der Tab bleibt, wie er war', async () => {
    const behind = await homeBehind()
    const target = { pane: view.activePane!, edge: 'right' as const }
    const before = viewTabs.tabs.list.find(({ id }) => id === behind)!.view
    dragStarted('a.md')
    expect(drag.zonesShown).toBe(true)
    expect(drag.edgePreview(target)).toBeUndefined()
    drag.dropAtEdge(target, { path: 'a.md' })
    dragStarted()
    expect(drag.edgePreview(target)).toBeUndefined()
    drag.dropAtEdge(target, { sessionId: sid('s') })
    expect(view.panes).toHaveLength(1)
    expect(viewTabs.tabs.list.find(({ id }) => id === behind)!.view).toBe(before)
  })

  it('eine Datei ohne Zuhause teilt wie bisher', async () => {
    await homeBehind()
    const target = { pane: view.activePane!, edge: 'right' as const }
    dragStarted('neu.md')
    expect(drag.edgePreview(target)).toBeDefined()
    drag.dropAtEdge(target, { path: 'neu.md' })
    expect(view.panes.map(({ content }) => content)).toEqual([undefined, file('neu.md')])
  })
})

describe('zwei Fenster (Entscheidung 17)', () => {
  it('eine Session mit Feld in einem Tab dahinter gehört hierher: kein Wechsel ins andere Fenster, ihr Tab kommt nach vorn', async () => {
    const behind = await homeBehind()
    terminals.openIds = []
    expect(terminals.isHere(sid('s'))).toBe(true)
    await sessionPanes.open(sid('s'))
    expect(api.terminal.showElsewhere).not.toHaveBeenCalled()
    expect(viewTabs.frontTab?.id).toBe(behind)
    expect(view.activeTerminal).toBe('s')
  })

  it('eine Session ohne Feld und ohne Terminal hier geht ins andere Fenster', async () => {
    await homeBehind()
    expect(terminals.isHere(sid('anders'))).toBe(false)
    await sessionPanes.open(sid('anders'))
    expect(api.terminal.showElsewhere).toHaveBeenCalledWith(sid('anders'))
    expect(viewTabs.sessionsInPanes.has(sid('anders'))).toBe(false)
  })
})
