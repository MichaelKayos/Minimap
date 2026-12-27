import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { HASH, SAVE_DELAY_MS, TEXT, open, press, useCanvasView, written } from './CanvasView.testutil'

// Vue Flow braucht eine echte Fläche; hier steht ein Platzhalter, dessen Ereignisse die Tests selbst auslösen.
const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))

// Der Arbeits-Thread rendert Markdown; ohne ihn zeigen die Knoten den reinen Text.
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

describe('CanvasView', () => {
  it('meldet sich für ihre Hälfte an, wartet mit „wird gelesen“ und zeigt dann die Leisten', async () => {
    const { wrapper, api, update } = await open({ text: null })
    expect(api.canvas.show).toHaveBeenCalledWith({ slot: 'p1', path: 'plan.canvas' })
    expect(api.canvas.watchFiles).toHaveBeenCalledWith({ slot: 'p1', canvasPath: 'plan.canvas', files: [] })
    expect(wrapper.get('[role=group]').attributes('aria-label')).toBe('Canvas')
    expect(wrapper.text()).toContain('Canvas wird gelesen …')
    expect(wrapper.emitted('mode')![0]).toEqual(['loading'])
    await update({ kind: 'text', text: TEXT, hash: HASH })
    expect(wrapper.find('[role=toolbar][aria-label="Canvas bearbeiten"]').exists()).toBe(true)
    expect(wrapper.emitted('mode')!.at(-1)).toEqual(['edit'])
    wrapper.unmount()
  })

  it('übergibt Vue Flow die Knoten des Dokuments und sperrt es, wenn nichts zu ändern ist', async () => {
    const { wrapper, vueFlow, update } = await open()
    expect((vueFlow().props('nodes') as { id: string }[]).map((n) => n.id)).toEqual(['a', 'b'])
    expect(vueFlow().props('nodesDraggable')).toBe(true)
    await update({ kind: 'text', text: '{"nodes": ', hash: 'x' })
    expect(vueFlow().props('nodesDraggable')).toBe(false)
    wrapper.unmount()
  })

  it('speichert nach dem Ziehen die neue Position mit dem inzwischen von außen geänderten Text', async () => {
    vi.useFakeTimers()
    const { wrapper, vueFlow, update, api } = await open()
    const drag = (x: number) => ({ nodes: [{ id: 'a', position: { x, y: 0 } }] })
    vueFlow().vm.$emit('nodeDragStart', drag(0))
    await update({ kind: 'text', text: TEXT.replace('Eins', 'Neu'), hash: 'extern' })
    vueFlow().vm.$emit('nodeDragStop', drag(42))
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    expect(api.canvas.save).toHaveBeenCalledWith(expect.objectContaining({ baseHash: 'extern' }))
    expect(written(api).nodes[0]).toMatchObject({ id: 'a', x: 42, text: 'Neu' })
    wrapper.unmount()
  })

  it('beachtet nur Meldungen der eigenen Hälfte und Datei', async () => {
    const { wrapper, update, api, vueFlow } = await open()
    await update({ kind: 'text', text: JSON.stringify({ nodes: [], edges: [] }), hash: 'z' }, 'p2')
    await update({ kind: 'text', text: JSON.stringify({ nodes: [], edges: [] }), hash: 'z' }, 'p1', 'andere.canvas')
    expect((vueFlow().props('nodes') as unknown[]).length).toBe(2)
    api.emit('canvas.files', { slot: 'p2', files: {} })
    wrapper.unmount()
  })

  it('zeigt eine nicht lesbare Datei nicht als Canvas', async () => {
    const { wrapper } = await open({ text: null })
    expect(wrapper.find('[role=toolbar]').exists()).toBe(false)
    wrapper.unmount()
  })

  describe('Anlegen', () => {
    it('legt einen Textknoten in der Mitte der Fläche an und schreibt nach der Wartezeit', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      await wrapper
        .findAll('[aria-label="Canvas bearbeiten"] button')
        .find((b) => b.text() === 'Text')!
        .trigger('click')
      await flushPromises()
      expect(api.canvas.save).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(api.canvas.save).toHaveBeenCalledWith(expect.objectContaining({ path: 'plan.canvas', baseHash: HASH }))
      expect(written(api).nodes).toHaveLength(3)
      expect(written(api).nodes[2]).toMatchObject({ type: 'text', width: 250, height: 60 })
      wrapper.unmount()
    })

    it('legt per Doppelklick auf die leere Fläche einen Textknoten an der Mausposition an', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      await wrapper.get('.vue-flow').trigger('dblclick', { clientX: 40.4, clientY: 80.6 })
      await flushPromises()
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes[2]).toMatchObject({ type: 'text', x: 40, y: 81 })
      wrapper.unmount()
    })

    it('legt per Doppelklick auf eine Leiste nichts an', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      await wrapper.get('.canvas-bars').trigger('dblclick')
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(api.canvas.save).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('legt Gruppe und Link an, und nur gültige Adressen', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      const button = (name: string) =>
        wrapper.findAll('[aria-label="Canvas bearbeiten"] button').find((b) => b.text() === name)!
      await button('Gruppe').trigger('click')
      await flushPromises()
      await button('Link').trigger('click')
      await wrapper.get('.link input').setValue('https://example.com')
      await wrapper.get('.link').trigger('submit')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes.map((n) => n['type'])).toEqual(['text', 'text', 'group', 'link'])
      expect(written(api).nodes[3]).toMatchObject({ url: 'https://example.com' })
      wrapper.unmount()
    })

    it('öffnet die Dateisuche und legt den gewählten Pfad als Dateiknoten an', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      await wrapper
        .findAll('[aria-label="Canvas bearbeiten"] button')
        .find((b) => b.text() === 'Datei')!
        .trigger('click')
      await wrapper.get('.pick').trigger('click')
      await flushPromises()
      expect(wrapper.find('.pick').exists()).toBe(false)
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes[2]).toMatchObject({ type: 'file', file: 'v/Notizen/neu.md', width: 400, height: 300 })
      wrapper.unmount()
    })

    it('berichtigt den Pfad, sobald der Hauptprozess das Ziel meldet', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      await wrapper
        .findAll('[aria-label="Canvas bearbeiten"] button')
        .find((b) => b.text() === 'Datei')!
        .trigger('click')
      await wrapper.get('.pick').trigger('click')
      await flushPromises()
      api.emit('canvas.files', {
        slot: 'p1',
        files: { 'v/Notizen/neu.md': { path: 'v/v/Notizen/neu.md', preview: { kind: 'none' } } }
      })
      await flushPromises()
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      // Das Ziel liegt unter dem Vault `v`: Der Pfad im Knoten gilt ab dort.
      expect(written(api).nodes[2]).toMatchObject({ file: 'Notizen/neu.md' })
      wrapper.unmount()
    })
  })

  describe('Vorschauen der Dateiknoten', () => {
    it('behält die Vorschau einer Datei, wenn das Ereignis der nächsten eintrifft (architecture/63)', async () => {
      const text = JSON.stringify({
        nodes: [
          { id: 'f1', type: 'file', x: 0, y: 0, width: 100, height: 50, file: 'a.md' },
          { id: 'f2', type: 'file', x: 0, y: 100, width: 100, height: 50, file: 'b.txt' }
        ],
        edges: []
      })
      const { wrapper, api } = await open({ text })
      // `files` ist der Stand, aus dem `canvasContextKey.file` den Knoten ihre Vorschau gibt.
      const shown = () => (wrapper.vm as unknown as { files: Record<string, unknown> }).files
      api.emit('canvas.files', { slot: 'p1', files: { 'a.md': { path: 'a.md', preview: { kind: 'none' } } } })
      await flushPromises()
      expect(shown()).toEqual({ 'a.md': { path: 'a.md', preview: { kind: 'none' } } })
      api.emit('canvas.files', {
        slot: 'p1',
        files: { 'b.txt': { path: 'b.txt', preview: { kind: 'none', tooLarge: true } } }
      })
      await flushPromises()
      // Beide stehen da; die frühere wurde nicht verdrängt.
      expect(shown()).toEqual({
        'a.md': { path: 'a.md', preview: { kind: 'none' } },
        'b.txt': { path: 'b.txt', preview: { kind: 'none', tooLarge: true } }
      })
      // Ein späteres Ereignis derselben Datei ersetzt nur deren Eintrag.
      api.emit('canvas.files', { slot: 'p1', files: { 'a.md': { path: 'neu/a.md', preview: { kind: 'none' } } } })
      await flushPromises()
      expect(shown()).toMatchObject({ 'a.md': { path: 'neu/a.md' }, 'b.txt': { preview: { tooLarge: true } } })
    })
  })

  describe('Stilleiste und Auswahl', () => {
    it('zeigt die Stilleiste nur bei einer Auswahl und meldet Änderungen an das Dokument', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      expect(wrapper.find('[aria-label="Stil der Auswahl"]').exists()).toBe(false)
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      const bar = wrapper.get('[aria-label="Stil der Auswahl"]')
      await bar.findAll('.swatch')[2]!.trigger('click')
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes[0]).toMatchObject({ id: 'a', color: '2' })
      expect(written(api).nodes[1]!['color']).toBeUndefined()
      wrapper.unmount()
    })

    it('löscht die Auswahl mit dem Knopf und mit der Entf-Taste', async () => {
      vi.useFakeTimers()
      const { wrapper, api } = await open()
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      await wrapper.get('button.remove').trigger('click')
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes.map((n) => n.id)).toEqual(['b'])
      flow.selectedNodes.value = [{ id: 'b' }]
      await flushPromises()
      press('Delete')
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).nodes).toEqual([])
      wrapper.unmount()
    })

    it('zeigt keine Stilleiste, wenn nichts zu ändern ist', async () => {
      const { wrapper, update } = await open()
      await update({ kind: 'text', text: '{"nodes": ', hash: 'x' })
      flow.selectedNodes.value = [{ id: 'a' }]
      await flushPromises()
      expect(wrapper.find('[aria-label="Stil der Auswahl"]').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('Kanten', () => {
    it('legt eine Kante an, wenn Vue Flow zwei Anschlüsse verbindet', async () => {
      vi.useFakeTimers()
      const { wrapper, api, vueFlow } = await open()
      vueFlow().vm.$emit('connect', { source: 'a', target: 'b', sourceHandle: 'right', targetHandle: 'left' })
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).edges).toEqual([
        expect.objectContaining({ fromNode: 'a', fromSide: 'right', toNode: 'b', toSide: 'left' })
      ])
      wrapper.unmount()
    })

    it('hängt das gezogene Ende einer Kante um', async () => {
      vi.useFakeTimers()
      const { wrapper, api, vueFlow } = await open({
        text: JSON.stringify({
          nodes: [
            { id: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50, text: '' },
            { id: 'b', type: 'text', x: 300, y: 0, width: 100, height: 50, text: '' },
            { id: 'c', type: 'text', x: 600, y: 0, width: 100, height: 50, text: '' }
          ],
          edges: [{ id: 'e', fromNode: 'a', fromSide: 'right', toNode: 'b', toSide: 'left' }]
        })
      })
      vueFlow().vm.$emit('reconnectStart', { edge: { id: 'e' }, handleType: 'source' })
      vueFlow().vm.$emit('reconnect', {
        edge: { id: 'e' },
        connection: { source: 'a', target: 'c', sourceHandle: 'right', targetHandle: 'top' }
      })
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
      expect(written(api).edges).toEqual([
        expect.objectContaining({ id: 'e', fromNode: 'a', toNode: 'c', toSide: 'top' })
      ])
      wrapper.unmount()
    })
  })
})
