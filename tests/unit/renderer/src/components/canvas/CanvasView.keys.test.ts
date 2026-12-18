import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { canvasContextKey, type CanvasContext } from '@src/renderer/src/composables/use-canvas-context'
import { SAVE_DELAY_MS, answerAsk, open, press, useCanvasView, written } from './CanvasView.testutil'

// Vue Flow braucht eine echte Fläche; hier steht ein Platzhalter, dessen Ereignisse die Tests selbst auslösen.
const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))

// Der Arbeits-Thread rendert Markdown; ohne ihn zeigen die Knoten den reinen Text.
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

describe('CanvasView', () => {
  describe('Tasten', () => {
    it('macht mit Strg+Z rückgängig und mit Strg+Umschalt+Z wieder her', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      press('z', { ctrlKey: true })
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(
        written(api)
          .nodes.map((n) => n.id)
          .sort()
      ).toEqual(['a', 'b'])
      press('z', { ctrlKey: true, shiftKey: true })
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes.map((n) => n.id)).toEqual(['b'])
      wrapper.unmount()
    })

    it('verschiebt die Auswahl mit den Pfeiltasten', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      press('ArrowRight')
      press('ArrowDown', { shiftKey: true })
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes[0]).toMatchObject({ x: 10, y: 1 })
      wrapper.unmount()
    })

    it('nimmt aufeinanderfolgende Pfeiltasten auf derselben Auswahl in einem Schritt zurück', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      press('ArrowRight')
      press('ArrowRight')
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes[0]).toMatchObject({ x: 20 })
      press('z', { ctrlKey: true })
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes[0]).toMatchObject({ x: 0 })
      wrapper.unmount()
    })

    it('hebt die Auswahl mit Esc auf', async () => {
      const { wrapper } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      document.body.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
      expect(flow.selectedNodes.value).toEqual([])
      wrapper.unmount()
    })

    it('lässt Tasten in Eingabefeldern und in der inaktiven Hälfte in Ruhe', async () => {
      vi.useFakeTimers()
      const inactive = await open({ active: false })
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      const event = new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true })
      document.body.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      inactive.wrapper.unmount()

      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      const input = wrapper.get(
        '.link-field, [aria-label="Stil der Auswahl"] input, [aria-label="Stil der Auswahl"] select'
      )
      input.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(api.canvas.save).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('überlässt Tasten einem offenen Dialog', async () => {
      const { wrapper } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      useOverlaysStore().open('dialog')
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      document.body.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      wrapper.unmount()
    })
  })

  describe('Hinweise', () => {
    it('zeigt nach dem Löschen der Datei den Hinweis, stellt sie wieder her und schließt', async () => {
      const { wrapper, api, update } = await open()
      await update({ kind: 'unavailable', reason: 'missing' })
      const banner = wrapper.get('[role=status]')
      expect(banner.classes()).toContain('is-deleted')
      expect(banner.text()).toContain('Die Datei wurde gelöscht oder umbenannt.')
      await banner
        .findAll('button')
        .find((b) => b.text() === 'Wiederherstellen')!
        .trigger('click')
      await flushPromises()
      expect(api.canvas.save).toHaveBeenCalledWith(expect.objectContaining({ create: true }))
      wrapper.unmount()
    })

    it('meldet „Schließen“ des Hinweises „gelöscht“ nach oben', async () => {
      const { wrapper, update } = await open()
      await update({ kind: 'unavailable', reason: 'missing' })
      await wrapper
        .get('[role=status]')
        .findAll('button')
        .find((b) => b.text() === 'Schließen')!
        .trigger('click')
      expect(wrapper.emitted('close')).toHaveLength(1)
      wrapper.unmount()
    })

    it('zeigt einen Schreibfehler mit „Erneut versuchen“', async () => {
      vi.useFakeTimers()
      const save = () => Promise.resolve<CanvasSaveResult>({ kind: 'failed', reason: 'locked', entry: 'a.canvas' })
      const { wrapper, api } = await open({ save })
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      const banner = wrapper.get('[role=status]')
      expect(banner.classes()).toContain('is-saveFailed')
      expect(banner.text()).toContain('a.canvas: Ein anderes Programm hält die Datei.')
      const before = api.canvas.save.mock.calls.length
      await banner.get('button').trigger('click')
      await flushPromises()
      expect(api.canvas.save.mock.calls.length).toBeGreaterThan(before)
      wrapper.unmount()
    })

    it('zeigt nichts, solange kein Hinweis ansteht', async () => {
      const { wrapper } = await open()
      expect(wrapper.find('[role=status]').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('Schließen', () => {
    it('lässt eine unveränderte Canvas ohne Frage schließen', async () => {
      const { wrapper } = await open()
      expect(await (wrapper.vm as unknown as { confirmLeave(): Promise<boolean> }).confirmLeave()).toBe(true)
      expect(useEditingStore().asking).toBeUndefined()
      wrapper.unmount()
    })

    it('schreibt vor dem Schließen und fragt erst, wenn es dreimal scheitert', async () => {
      vi.useFakeTimers()
      const save = () => Promise.resolve<CanvasSaveResult>({ kind: 'failed', reason: 'locked', entry: 'a.canvas' })
      const { wrapper, api } = await open({ save })
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      const leave = (wrapper.vm as unknown as { confirmLeave(): Promise<boolean> }).confirmLeave()
      await vi.advanceTimersByTimeAsync(1000)
      vi.useRealTimers()
      const asked = await answerAsk('cancel')
      expect(asked.message).toContain('Änderungen')
      expect(asked.choices.map(({ id }) => id)).toEqual(['discard', 'cancel'])
      expect(await leave).toBe(false)
      expect(api.canvas.save.mock.calls.length).toBeGreaterThanOrEqual(3)
      wrapper.unmount()
    })

    it('lässt nach „Verwerfen“ in der Rückfrage der App schließen', async () => {
      vi.useFakeTimers()
      const save = () => Promise.resolve<CanvasSaveResult>({ kind: 'failed', reason: 'locked', entry: 'a.canvas' })
      const { wrapper } = await open({ save })
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      const leave = (wrapper.vm as unknown as { confirmLeave(): Promise<boolean> }).confirmLeave()
      await vi.advanceTimersByTimeAsync(1000)
      vi.useRealTimers()
      await answerAsk('discard')
      expect(await leave).toBe(true)
      wrapper.unmount()
    })

    it('lässt nach erfolgreichem Schreiben ohne Frage schließen', async () => {
      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      expect(await (wrapper.vm as unknown as { confirmLeave(): Promise<boolean> }).confirmLeave()).toBe(true)
      expect(written(api).nodes.map((n) => n.id)).toEqual(['b'])
      expect(useEditingStore().asking).toBeUndefined()
      wrapper.unmount()
    })

    it('meldet sich beim Entfernen ab und beendet die Beobachtung der Dateien', async () => {
      const { wrapper, api } = await open()
      expect(api.listeners('canvas.update')).toBe(1)
      expect(api.listeners('canvas.files')).toBe(1)
      wrapper.unmount()
      expect(api.listeners('canvas.update')).toBe(0)
      expect(api.listeners('canvas.files')).toBe(0)
      expect(api.canvas.show).toHaveBeenLastCalledWith({ slot: 'p1' })
    })

    it('schreibt beim Entfernen noch, was offen ist', async () => {
      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      wrapper.unmount()
      await flushPromises()
      expect(written(api).nodes.map((n) => n.id)).toEqual(['b'])
    })
  })

  describe('Sichtbare Dateien', () => {
    it('meldet die Dateien der Knoten im Ausschnitt, gedrosselt und nur bei Änderung', async () => {
      vi.useFakeTimers()
      const { wrapper, api, update } = await open({
        text: JSON.stringify({
          nodes: [{ id: 'f', type: 'file', x: 0, y: 0, width: 100, height: 50, file: 'a.md' }],
          edges: []
        })
      })
      await vi.advanceTimersByTimeAsync(250)
      expect(api.canvas.watchFiles).toHaveBeenLastCalledWith({ slot: 'p1', canvasPath: 'plan.canvas', files: ['a.md'] })
      const calls = api.canvas.watchFiles.mock.calls.length
      await update({
        kind: 'text',
        text: JSON.stringify({
          nodes: [
            { id: 'f', type: 'file', x: 0, y: 0, width: 100, height: 50, file: 'a.md' },
            { id: 'g', type: 'file', x: 0, y: 100, width: 100, height: 50, file: 'b.md' }
          ],
          edges: []
        }),
        hash: 'h9'
      })
      expect(api.canvas.watchFiles.mock.calls.length).toBe(calls)
      await vi.advanceTimersByTimeAsync(250)
      expect(api.canvas.watchFiles).toHaveBeenLastCalledWith({
        slot: 'p1',
        canvasPath: 'plan.canvas',
        files: ['a.md', 'b.md']
      })
      wrapper.unmount()
    })
  })
})

describe('CanvasView: Datei im Standardprogramm öffnen', () => {
  /** Der Kontext, den die Ansicht ihren Knoten bereitstellt. */
  async function context() {
    const view = await open()
    const provided = (view.wrapper.vm as unknown as { $: { provides: Record<symbol, unknown> } }).$.provides
    return { ...view, ctx: provided[canvasContextKey as symbol] as CanvasContext }
  }

  it('zeigt „Wird geöffnet …“, solange es läuft, und nimmt weitere Klicks nicht an', async () => {
    const { wrapper, api, ctx } = await context()
    let finish: (reason: string | null) => void = () => undefined
    api.preview.openFile.mockReturnValue(new Promise<string | null>((resolve) => (finish = resolve)))
    ctx.openFile('Notizen/plan.md')
    ctx.openFile('Notizen/plan.md')
    await flushPromises()
    expect(api.preview.openFile).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[role=status][aria-busy=true]').text()).toBe('Wird geöffnet …')
    finish(null)
    await flushPromises()
    expect(wrapper.find('[aria-busy=true]').exists()).toBe(false)
    ctx.openFile('Notizen/plan.md')
    expect(api.preview.openFile).toHaveBeenCalledTimes(2)
  })

  it('nennt den Grund, wenn das Öffnen nicht ging', async () => {
    const { wrapper, api, ctx } = await context()
    api.preview.openFile.mockResolvedValue('Kein Programm')
    ctx.openFile('Notizen/plan.md')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toBe('Ließ sich nicht öffnen: Kein Programm')
  })

  it('nennt auch einen abgelehnten Aufruf als Grund', async () => {
    const { wrapper, api, ctx } = await context()
    api.preview.openFile.mockRejectedValue('Abbruch')
    ctx.openFile('Notizen/plan.md')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toBe('Ließ sich nicht öffnen: Abbruch')
  })
})
