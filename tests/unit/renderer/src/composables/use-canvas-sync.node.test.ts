import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, shallowRef } from 'vue'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { useCanvasSync } from '@src/renderer/src/composables/use-canvas-sync'
import { canvasSlots } from '@src/renderer/src/frame/pane-slots'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import type { CanvasFilePreview } from '@src/shared/contract/canvas'
import type { PaneId } from '@src/shared/pane'

let api: FakeApi
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
  vi.stubGlobal('window', new EventTarget())
})
afterEach(() => vi.unstubAllGlobals())

const pane = 'p1' as PaneId
const image = (url: string): CanvasFilePreview => ({ path: url, preview: { kind: 'image', url } })

function setup() {
  const leave = {
    confirmLeave: vi.fn(async () => true),
    hasUnsaved: vi.fn(() => false),
    prepareLeave: vi.fn(async () => undefined),
    onUnload: vi.fn(),
    close: vi.fn()
  }
  const canvas = { receive: vi.fn() }
  const files = shallowRef<Record<string, CanvasFilePreview>>({ 'a.png': image('a') })
  const sendWatched = vi.fn()
  const guards = useLeaveGuardsStore()
  const register = vi.spyOn(guards, 'registerLeaveGuard')
  const unregister = vi.spyOn(guards, 'unregisterLeaveGuard')
  const scope = effectScope()
  const sync = scope.run(() =>
    useCanvasSync(
      { pane, path: 'plan.canvas', canvas: canvas as never, files, sendWatched, leave },
      { canvas: api.canvas, guards }
    )
  )!
  return { sync, scope, leave, canvas, files, sendWatched, register, unregister }
}

describe('useCanvasSync: Canvas, Hauptprozess und Feld (infrastructure/24)', () => {
  it('meldet beim Start Wächter und Slot an, lässt die Datei beobachten und meldet den Ausschnitt', () => {
    const { sync, leave, sendWatched, register } = setup()
    sync.start()
    expect(register).toHaveBeenCalledWith(pane, leave.confirmLeave, leave.hasUnsaved, leave.prepareLeave)
    expect(api.canvas.show).toHaveBeenCalledWith({ slot: pane, path: 'plan.canvas' })
    expect(sendWatched).toHaveBeenCalledWith(true)
    sync.stop()
  })

  it('übernimmt nur den Stand dieser Canvas in diesem Feld', () => {
    const { sync, canvas } = setup()
    sync.start()
    const state = { kind: 'tooLarge' } as const
    api.emit('canvas.update', { slot: 'p2', path: 'plan.canvas', state })
    api.emit('canvas.update', { slot: pane, path: 'alt.canvas', state })
    expect(canvas.receive).not.toHaveBeenCalled()
    api.emit('canvas.update', { slot: pane, path: 'plan.canvas', state })
    expect(canvas.receive).toHaveBeenCalledWith(state)
    sync.stop()
  })

  it('ergänzt die Dateien dieses Feldes und behält die übrigen', () => {
    const { sync, files } = setup()
    sync.start()
    api.emit('canvas.files', { slot: 'p2', files: { 'x.png': image('x') } })
    expect(Object.keys(files.value)).toEqual(['a.png'])
    api.emit('canvas.files', { slot: pane, files: { 'b.png': image('b') } })
    expect(Object.keys(files.value)).toEqual(['a.png', 'b.png'])
    sync.stop()
  })

  it('meldet beim Stopp alles ab, beendet die Beobachtung und schließt die Canvas', () => {
    const { sync, leave, unregister } = setup()
    sync.start()
    api.canvas.show.mockClear()
    sync.stop()
    expect(unregister).toHaveBeenCalledWith(pane, leave.confirmLeave)
    expect(api.listeners('canvas.update')).toBe(0)
    expect(api.listeners('canvas.files')).toBe(0)
    expect(api.canvas.show).toHaveBeenCalledWith({ slot: pane })
    expect(leave.close).toHaveBeenCalled()
  })

  it('beendet die Beobachtung nicht, wenn eine neue Ansicht den Slot schon hält', () => {
    const { sync, leave } = setup()
    sync.start()
    const newer = vi.fn(async () => true)
    canvasSlots.claim(pane, newer)
    api.canvas.show.mockClear()
    sync.stop()
    expect(api.canvas.show).not.toHaveBeenCalled()
    expect(leave.close).toHaveBeenCalled()
    canvasSlots.release(pane, newer)
  })

  it('sichert vor dem Entladen des Fensters, bis der Scope endet', () => {
    const { scope, leave } = setup()
    window.dispatchEvent(new Event('beforeunload'))
    expect(leave.onUnload).toHaveBeenCalledTimes(1)
    scope.stop()
    window.dispatchEvent(new Event('beforeunload'))
    expect(leave.onUnload).toHaveBeenCalledTimes(1)
  })
})
