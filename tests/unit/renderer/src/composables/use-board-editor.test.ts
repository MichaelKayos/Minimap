import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { canvasRenderer } from '@src/renderer/src/plugins/canvas'
import { useCanvasDocumentsStore } from '@src/renderer/src/stores/canvas-documents'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWhiteboardEditorStore } from '@src/renderer/src/stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardScopeStore } from '@src/renderer/src/stores/whiteboard-scope'
import { fakeApi } from '@tests/unit/api-module'
import type { CanvasState } from '@src/shared/canvas/model'

const plan = { path: 'Whiteboards/Plan.canvas', name: 'Plan' }
const mine = { scope: 'personal', path: 'Meins.canvas', name: 'Meins' } as const

const readable: CanvasState = { kind: 'text', text: '{"nodes":[],"edges":[]}', hash: 'h' }

/** `state`: was der Wächter dem Dokument des Boards meldet. */
function setUp(navigated = true, state = readable) {
  const { document } = useCanvasDocumentsStore().acquire({ scope: 'project', path: plan.path })
  document.receive(state)
  const navigate = vi.spyOn(useViewStore(), 'navigate').mockResolvedValue(navigated)
  const library = useWhiteboardLibraryStore()
  const scope = useWhiteboardScopeStore()
  scope.choose('personal')
  library.open(mine)
  return { document, navigate, library, scope, open: () => canvasRenderer.boardEditor!(plan) }
}

describe('Beitrag `boardEditor` der Canvas', () => {
  beforeEach(() => {
    fakeApi()
    setActivePinia(createPinia())
  })

  it('zeigt die Datei im Editor des Bereichs „Projekt“', async () => {
    const { open, library, scope, navigate } = setUp()
    expect(await open()).toBe('shown')
    expect(library.opened).toEqual({ scope: 'project', ...plan })
    expect(scope.scope).toBe('project')
    expect(navigate).toHaveBeenCalledWith({ type: 'page', kind: 'whiteboards' })
  })

  it('sagt das offene Board nein, bleiben Board und Bereich', async () => {
    const { open, library, scope, navigate } = setUp()
    const leave = vi.fn(() => Promise.resolve(false))
    useWhiteboardEditorStore().register(leave)
    expect(await open()).toBe('stayed')
    expect(leave).toHaveBeenCalledOnce()
    expect([library.opened, scope.scope]).toEqual([mine, 'personal'])
    expect(navigate).not.toHaveBeenCalled()
  })

  it('ist das Board schon offen, fragt nichts', async () => {
    const { open, library } = setUp()
    library.open({ scope: 'project', ...plan })
    const leave = vi.fn(() => Promise.resolve(false))
    useWhiteboardEditorStore().register(leave)
    expect(await open()).toBe('shown')
    expect(leave).not.toHaveBeenCalled()
  })

  it('bleibt die Seite davor stehen, gilt wieder, was vorher offen war', async () => {
    const { open, library, scope } = setUp(false)
    expect(await open()).toBe('stayed')
    await flushPromises()
    expect([library.opened, scope.scope]).toEqual([mine, 'personal'])
  })

  it('ist erst fertig, wenn das Dokument lesbar dasteht', async () => {
    setUp()
    const { document: fresh } = useCanvasDocumentsStore().acquire({ scope: 'project', path: 'Whiteboards/Neu.canvas' })
    const done = vi.fn()
    void canvasRenderer.boardEditor!({ path: 'Whiteboards/Neu.canvas', name: 'Neu' }).then(done)
    await vi.waitFor(() => expect(useWhiteboardLibraryStore().opened?.name).toBe('Neu'))
    await flushPromises()
    expect(done).not.toHaveBeenCalled()
    fresh.receive(readable)
    await vi.waitFor(() => expect(done).toHaveBeenCalledWith('shown'))
  })

  it.each<CanvasState>([
    { kind: 'unavailable', reason: 'missing' },
    { kind: 'text', text: '{', hash: 'h' },
    { kind: 'tooLarge' }
  ])('zeigt sich die Datei nicht ($kind), gilt wieder, was vorher offen war', async (state) => {
    const { open, library, scope } = setUp(true, state)
    expect(await open()).toBe('unreadable')
    expect([library.opened, scope.scope]).toEqual([mine, 'personal'])
  })

  it('schon offen, inzwischen gelöscht: Der alte Stand zählt nicht als gezeigt', async () => {
    const { open, document } = setUp()
    document.receive({ kind: 'unavailable', reason: 'missing' })
    expect(await open()).toBe('unreadable')
  })
})
