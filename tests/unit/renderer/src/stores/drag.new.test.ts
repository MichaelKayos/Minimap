import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { ClaudeStatus } from '@src/shared/claude-check'
import type { Content, Edge, LayoutNode } from '@src/renderer/src/frame/layout'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'

/** „Neue Session“ und „Neues Terminal“ im Fenster „Daneben“ (terminal/56). */

let api: FakeApi
let drag: ReturnType<typeof useDragStore>
let shells: ReturnType<typeof useShellsStore>
let view: ReturnType<typeof useViewStore>

const file = (path: string): Content => ({ kind: 'file', path })
const fresh = { kind: 'session', id: 'neu', reading: false } as const
const edges: Edge[] = ['left', 'right', 'top', 'bottom']
const failed: ClaudeStatus = { state: 'failed', missing: 'fehlt', fix: { kind: 'install', command: 'x' }, details: '' }

beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  drag = useDragStore()
  shells = useShellsStore()
  view = useViewStore()
  // Zwei Felder: p1 links mit a.md, p2 rechts mit b.md und aktiv.
  void view.navigate({ type: 'show', content: file('a.md') })
  void view.navigate({ type: 'split', edge: 'right', content: file('b.md') })
})

/** Die Teilung, in der das Feld `id` unmittelbar steht. */
function parentOf(node: LayoutNode, id: string): Extract<LayoutNode, { kind: 'split' }> | undefined {
  if (node.kind === 'pane') return undefined
  if (node.children.some((child) => child.kind === 'pane' && child.id === id)) return node
  return node.children.map((child) => parentOf(child, id)).find(Boolean)
}

/** Ob das Feld `added` an der Seite `edge` des Feldes `origin` steht. */
function besideAt(added: string, origin: string, edge: Edge): boolean {
  const parent = parentOf(view.layout!.root, added)
  if (!parent || parent !== parentOf(view.layout!.root, origin)) return false
  const ids = parent.children.map((child) => (child.kind === 'pane' ? child.id : ''))
  const step = edge === 'left' || edge === 'top' ? -1 : 1
  const direction = edge === 'left' || edge === 'right' ? 'row' : 'column'
  return parent.direction === direction && ids.indexOf(added) === ids.indexOf(origin) + step
}

describe('Gewählt und mit einer Seite bestätigt', () => {
  it.each(edges)(
    '„Neues Terminal“ öffnet eine Shell im neuen Feld %s neben dem Ausgangsfeld, das aktiv wird',
    (edge) => {
      drag.openPicker('p1')
      drag.chooseNewAtEdge(edge, 'shell')
      expect(drag.pickerOpen).toBe(false)
      expect(shells.shells.map(({ id }) => id)).toEqual(['1'])
      expect(view.contentOf('p3')).toEqual({ kind: 'shell', shell: '1' })
      expect(view.activePane).toBe('p3')
      expect(besideAt('p3', 'p1', edge)).toBe(true)
      expect(view.contentOf('p2')).toEqual(file('b.md'))
    }
  )

  it.each(edges)('„Neue Session“ startet im neuen Feld %s neben dem Ausgangsfeld, das aktiv wird', async (edge) => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    drag.openPicker('p1')
    drag.chooseNewAtEdge(edge, 'session')
    expect(drag.pickerOpen).toBe(false)
    // Bis die Session ihre ID hat, zeigt das neue Feld den Start.
    expect(view.contentOf('p3')).toBeUndefined()
    expect(view.activePane).toBe('p3')
    expect(besideAt('p3', 'p1', edge)).toBe(true)
    await flushPromises()
    expect(api.newSession.start).toHaveBeenCalledWith({ requestId: expect.any(Number) })
    expect(view.contentOf('p3')).toEqual(fresh)
    expect(view.activePane).toBe('p3')
    expect(view.contentOf('p1')).toEqual(file('a.md'))
  })

  it('scheitert der Start, geht das neue Feld wieder; die übrigen bleiben', async () => {
    api.newSession.start.mockResolvedValue({ ok: false, failure: { kind: 'cli-failed', message: 'geht nicht' } })
    drag.openPicker('p1')
    drag.chooseNewAtEdge('bottom', 'session')
    expect(view.panes).toHaveLength(3)
    await flushPromises()
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md'), file('b.md')])
  })

  it('ohne Claude Code startet „Neue Session“ nichts und teilt nichts; „Neues Terminal“ geht', async () => {
    api.app.claudeStatus.mockResolvedValue(failed)
    useStartupStore().follow()
    await flushPromises()
    drag.openPicker('p1')
    drag.chooseNewAtEdge('right', 'session')
    await flushPromises()
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(view.panes).toHaveLength(2)
    expect(useStartupStore().troubleshooting).toBe(true)

    drag.openPicker('p1')
    drag.chooseNewAtEdge('right', 'shell')
    expect(view.contentOf('p3')).toEqual({ kind: 'shell', shell: '1' })
  })

  it('tut nichts, wenn das Popup zu ist oder für ein leeres Feld offen', () => {
    drag.chooseNewAtEdge('left', 'shell')
    void view.navigate({ type: 'split', edge: 'bottom' })
    drag.openPicker(view.activePane, 'into')
    drag.chooseNewAtEdge('left', 'shell')
    expect(shells.shells).toEqual([])
    expect(drag.pickerOpen).toBe(true)
  })
})

describe('An einen Rand gezogen: wie gewählt und mit einer Seite bestätigt', () => {
  it.each(edges)('„Neues Terminal“ an die Randzone %s eines Feldes', (edge) => {
    drag.dragging = 'session'
    drag.dropAtEdge({ pane: 'p1', edge }, { fresh: 'shell' })
    expect(view.contentOf('p3')).toEqual({ kind: 'shell', shell: '1' })
    expect(besideAt('p3', 'p1', edge)).toBe(true)
    expect(drag.dragging).toBeUndefined()
  })

  it('„Neue Session“ an die Randzone eines Feldes', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    drag.dragging = 'session'
    drag.dropAtEdge({ pane: 'p2', edge: 'top' }, { fresh: 'session' })
    expect(besideAt('p3', 'p2', 'top')).toBe(true)
    await flushPromises()
    expect(view.contentOf('p3')).toEqual(fresh)
  })

  it('beide am äußeren Rand: über die ganze Höhe bzw. Breite', async () => {
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    drag.dragging = 'session'
    drag.dropAtEdge({ pane: 'root', edge: 'left' }, { fresh: 'shell' })
    expect(view.layout!.root).toMatchObject({ direction: 'row', children: [{ id: 'p3' }, { id: 'p1' }, { id: 'p2' }] })
    expect(view.contentOf('p3')).toEqual({ kind: 'shell', shell: '1' })
    drag.dragging = 'session'
    drag.dropAtEdge({ pane: 'root', edge: 'bottom' }, { fresh: 'session' })
    expect(view.layout!.root).toMatchObject({ direction: 'column', children: [{}, { id: 'p4' }] })
    expect(view.activePane).toBe('p4')
    await flushPromises()
    expect(view.contentOf('p4')).toEqual(fresh)
  })

  it('ohne Ziehen tut das Loslassen nichts', () => {
    drag.dropAtEdge({ pane: 'p1', edge: 'left' }, { fresh: 'shell' })
    expect(shells.shells).toEqual([])
    expect(view.panes).toHaveLength(2)
  })
})

describe('Neue Session an einer Seite (newSessions.startAt)', () => {
  it('ohne dieses Feld startet nichts und kein Feld wird gefüllt', async () => {
    await useNewSessionStore().startAt({ pane: 'p9', edge: 'left' })
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md'), file('b.md')])
  })
})

describe('Neue Shell an einer Seite (shells.openAt)', () => {
  it('ohne dieses Feld oder ohne Anordnung entsteht keine Shell', () => {
    shells.openAt({ pane: 'p9', edge: 'left' })
    expect(shells.shells).toEqual([])
    void view.navigate({ type: 'grid' })
    shells.openAt({ pane: 'p1', edge: 'left' })
    shells.openAt({ pane: 'root', edge: 'left' })
    expect(shells.shells).toEqual([])
  })
})
