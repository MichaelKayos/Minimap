import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, shallowRef } from 'vue'
import { fakeApi } from '@tests/unit/api-module'
import { useCanvasLeave } from '@src/renderer/src/composables/use-canvas-leave'
import { useWhiteboardNavigation } from '@src/renderer/src/composables/use-whiteboard-navigation'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useWhiteboardEditorStore } from '@src/renderer/src/stores/whiteboard-editor'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'

/** Ein Board, das sich nicht schreiben lässt, mit den Wächtern des Editors; `ask` ist die Rückfrage. */
function setUp(answer: 'discard' | 'cancel') {
  const ask = vi.spyOn(useEditingStore(), 'ask').mockResolvedValue(answer)
  const doc = shallowRef<object>({ nodes: [], edges: [] })
  const canvas = { doc, dirty: ref(true), flush: () => Promise.resolve(false) }
  const edit = { editing: ref<string>(), end: () => undefined, hasUnsaved: () => false }
  const leave = effectScope().run(() =>
    useCanvasLeave({
      path: 'plan.canvas',
      usable: () => true,
      canvas: canvas as never,
      edit: edit as never,
      release: () => undefined
    })
  )!
  useWhiteboardEditorStore().register(leave.confirmLeave)
  useLeaveGuardsStore().guardPage(() => (leave.hasUnsaved() ? leave.confirmLeave() : undefined), leave.hasUnsaved)
  const library = useWhiteboardLibraryStore()
  library.open({ scope: 'project', path: 'plan.canvas', name: 'Plan' })
  return { ask, doc, edit, leave, library, navigation: useWhiteboardNavigation() }
}

describe('Rückfrage beim Verlassen eines Boards', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 200 })
    fakeApi()
    setActivePinia(createPinia())
    return () => vi.useRealTimers()
  })

  it.each([
    ['eine Ansicht', ({ navigation }: ReturnType<typeof setUp>) => navigation.showView('all')],
    ['die Vorlagen', ({ navigation }: ReturnType<typeof setUp>) => navigation.showTemplates()],
    [
      'ein anderes Board',
      ({ navigation }: ReturnType<typeof setUp>) => navigation.openBoard({ id: 'b', path: 'b.canvas', name: 'B' })
    ]
  ])('„Verwerfen“ gilt für den ganzen Weg in %s: gefragt wird einmal', async (_way, go) => {
    const app = setUp('discard')
    await go(app)
    expect(app.ask).toHaveBeenCalledOnce()
    expect(app.library.opened?.path).not.toBe('plan.canvas')
  })

  it('wer nach „Verwerfen“ doch weiterarbeitet, wird wieder gefragt', async () => {
    const { ask, doc, edit, leave } = setUp('discard')
    expect(await leave.confirmLeave()).toBe(true)
    expect(leave.hasUnsaved()).toBe(false)
    doc.value = { nodes: [], edges: [] }
    expect(leave.hasUnsaved()).toBe(true)
    await leave.confirmLeave()
    edit.editing.value = 'a'
    await leave.confirmLeave()
    expect(ask).toHaveBeenCalledTimes(3)
  })

  it('„Abbrechen“ behält das Board, und die nächste Frage kommt', async () => {
    const { ask, library, navigation } = setUp('cancel')
    await navigation.showView('all')
    await navigation.showView('all')
    expect(library.opened?.path).toBe('plan.canvas')
    expect(ask).toHaveBeenCalledTimes(2)
  })
})

describe('Speicherbereich wechseln mit offenem Board', () => {
  beforeEach(() => {
    fakeApi()
    setActivePinia(createPinia())
  })

  it.each([
    [true, 'personal', undefined],
    [false, 'project', 'plan.canvas']
  ])('fragt erst das Board (%s)', async (allowed, scope, path) => {
    const library = useWhiteboardLibraryStore()
    library.open({ scope: 'project', path: 'plan.canvas', name: 'Plan' })
    const leave = vi.fn(() => Promise.resolve(allowed))
    useWhiteboardEditorStore().register(leave)
    const { useWhiteboardScopeStore } = await import('@src/renderer/src/stores/whiteboard-scope')
    await useWhiteboardNavigation().showScope('personal')
    expect(leave).toHaveBeenCalledOnce()
    expect([useWhiteboardScopeStore().scope, library.opened?.path]).toEqual([scope, path])
  })
})
