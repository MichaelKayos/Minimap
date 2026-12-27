import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, shallowRef } from 'vue'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { useWhiteboardSync } from '@src/renderer/src/composables/use-whiteboard-sync'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import type { CanvasFilePreview } from '@src/shared/contract/canvas'
import type { WhiteboardScope } from '@src/shared/contract/whiteboard-library'

let api: FakeApi
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
  vi.stubGlobal('window', new EventTarget())
})
afterEach(() => vi.unstubAllGlobals())

function setup(scope: WhiteboardScope = 'personal', unsaved = false) {
  const leave = {
    confirmLeave: vi.fn(async () => true),
    hasUnsaved: vi.fn(() => unsaved),
    prepareLeave: vi.fn(async () => undefined),
    onUnload: vi.fn(),
    close: vi.fn()
  }
  const canvas = { receive: vi.fn() }
  const files = shallowRef<Record<string, CanvasFilePreview>>({})
  const sendWatched = vi.fn()
  const sync = effectScope().run(() =>
    useWhiteboardSync({ scope, path: 'plan.canvas', canvas, files, sendWatched, leave })
  )!
  return { sync, leave, canvas, files, sendWatched }
}

const state = { kind: 'tooLarge' } as const

describe('useWhiteboardSync: Board der Bibliothek und Hauptprozess (whiteboard-canvas/01)', () => {
  it('lässt das Board in seinem Bereich beobachten und übernimmt nur dessen Stand', () => {
    const { sync, canvas } = setup()
    sync.start()
    expect(api.whiteboardLibrary.show).toHaveBeenCalledWith({ scope: 'personal', path: 'plan.canvas' })
    api.emit('whiteboardLibrary.update', { scope: 'project', path: 'plan.canvas', state })
    api.emit('whiteboardLibrary.update', { scope: 'personal', path: 'andere.canvas', state })
    expect(canvas.receive).not.toHaveBeenCalled()
    api.emit('whiteboardLibrary.update', { scope: 'personal', path: 'plan.canvas', state })
    expect(canvas.receive).toHaveBeenCalledWith(state)
    sync.stop()
  })

  it('meldet die Dateiknoten sofort nach dem Zeigen und übernimmt nur die des eigenen Boards (whiteboard-canvas/04)', () => {
    const { sync, files, sendWatched } = setup()
    sync.start()
    expect(sendWatched).toHaveBeenCalledWith(true)
    expect(api.whiteboardLibrary.show.mock.invocationCallOrder[0]).toBeLessThan(
      sendWatched.mock.invocationCallOrder[0]!
    )
    const a: CanvasFilePreview = { path: 'a.md', preview: { kind: 'unavailable', reason: 'missing' } }
    api.emit('whiteboardLibrary.files', { scope: 'project', path: 'plan.canvas', files: { 'a.md': a } })
    expect(files.value).toEqual({})
    api.emit('whiteboardLibrary.files', { scope: 'personal', path: 'plan.canvas', files: { 'a.md': a } })
    expect(files.value).toEqual({ 'a.md': a })
    sync.stop()
    expect(api.listeners('whiteboardLibrary.files')).toBe(0)
  })

  it('fragt vor dem Verlassen der Seite nur mit ungeschriebenen Änderungen', async () => {
    const quiet = setup('project', false)
    quiet.sync.start()
    expect(useLeaveGuardsStore().confirmPage({ kind: 'grid' } as never)).toBeUndefined()
    // Ein stiller Wechsel (Agent, Handy) fragt nur nach, ob es etwas zu schützen gibt.
    expect(useLeaveGuardsStore().pageGuarded()).toBe(false)
    quiet.sync.stop()

    const busy = setup('project', true)
    busy.sync.start()
    expect(await useLeaveGuardsStore().confirmPage({ kind: 'grid' } as never)).toBe(true)
    expect(busy.leave.confirmLeave).toHaveBeenCalled()
    expect(useLeaveGuardsStore().pageGuarded()).toBe(true)
    busy.sync.stop()
  })

  it('fragt auch vor dem Schließen des Fensters, bis sie geht', async () => {
    const removed = vi.fn()
    const add = vi.spyOn(useEditingStore(), 'addLeaveCheck').mockReturnValue(removed)
    const { sync, leave } = setup()
    sync.start()
    const check = add.mock.calls.at(-1)![0]
    expect(await check(vi.fn(), vi.fn())).toBe(true)
    expect(leave.confirmLeave).toHaveBeenCalledTimes(1)
    sync.stop()
    expect(removed).toHaveBeenCalled()
  })

  it('meldet beim Stopp alles ab und schließt die Canvas', () => {
    const { sync, leave } = setup()
    sync.start()
    sync.stop()
    expect(api.listeners('whiteboardLibrary.update')).toBe(0)
    expect(api.whiteboardLibrary.show).toHaveBeenLastCalledWith({ scope: 'personal' })
    expect(useLeaveGuardsStore().confirmPage({ kind: 'grid' } as never)).toBeUndefined()
    expect(leave.close).toHaveBeenCalled()
  })

  it('beendet nicht den Wächter eines Boards, das schon danach geöffnet wurde', () => {
    const old = setup()
    old.sync.start()
    const next = setup()
    next.sync.start()
    api.whiteboardLibrary.show.mockClear()
    old.sync.stop()
    expect(api.whiteboardLibrary.show).not.toHaveBeenCalled()
    expect(old.leave.close).toHaveBeenCalled()
    next.sync.stop()
    expect(api.whiteboardLibrary.show).toHaveBeenCalledWith({ scope: 'personal' })
  })
})
