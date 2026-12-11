import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { canvasContextKey, type CanvasContext } from '@src/renderer/src/composables/use-canvas-context'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'

// Vue Flow braucht eine echte Fläche; hier steht ein Platzhalter, dessen Ereignisse die Tests selbst auslösen.
const flow = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    selectedNodes: ref<{ id: string }[]>([]),
    selectedEdges: ref<{ id: string }[]>([]),
    viewport: ref({ x: 0, y: 0, zoom: 1 }),
    store: {
      dimensions: { width: 0, height: 0 },
      nodes: [] as { id: string; hidden?: boolean }[],
      edges: [] as { id: string; hidden?: boolean }[]
    }
  }
})
vi.mock('@xyflow/vue', async () => {
  const { defineComponent: define, h: render } = await import('vue')
  const noop = (): void => undefined
  return {
    VueFlowInjection: Symbol('VueFlow'),
    Position: { Top: 'top', Right: 'right', Bottom: 'bottom', Left: 'left' },
    Background: define({ name: 'Background', setup: () => () => null }),
    Handle: define({ name: 'Handle', setup: () => () => null }),
    NodeResizer: define({ name: 'NodeResizer', setup: () => () => null }),
    EdgeLabelRenderer: define({ name: 'EdgeLabelRenderer', setup: () => () => null }),
    VueFlow: define({
      name: 'VueFlow',
      props: ['id', 'nodes', 'edges', 'nodesDraggable', 'nodesConnectable', 'edgesReconnectable'],
      emits: [
        'update:nodes',
        'update:edges',
        'init',
        'nodesInitialized',
        'connectStart',
        'connect',
        'connectEnd',
        'reconnectStart',
        'reconnect',
        'reconnectEnd',
        'nodeDoubleClick',
        'nodeDragStart',
        'nodeDrag',
        'nodeDragStop',
        'selectionDragStart',
        'selectionDrag',
        'selectionDragStop'
      ],
      setup:
        (_props, { slots }) =>
        () =>
          render('div', { class: 'vue-flow' }, slots['default']?.())
    }),
    setupVueFlow: () => ({
      fitView: vi.fn(),
      screenToFlowPosition: (point: { x: number; y: number }) => point,
      updateNode: vi.fn(),
      updateNodeDimensions: noop,
      getSelectedNodes: flow.selectedNodes,
      getSelectedEdges: flow.selectedEdges,
      addSelectedNodes: vi.fn((nodes: { id: string }[]) => (flow.selectedNodes.value = nodes)),
      addSelectedEdges: vi.fn(noop),
      removeSelectedNodes: vi.fn(() => (flow.selectedNodes.value = [])),
      removeSelectedEdges: vi.fn(() => (flow.selectedEdges.value = [])),
      getNode: (id: string) => ({ id }),
      getInternalNode: vi.fn(),
      viewport: flow.viewport
    }),
    useVueFlowStore: () => flow.store
  }
})

// Der Arbeits-Thread rendert Markdown; ohne ihn zeigen die Knoten den reinen Text.
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

/** So lange nach der letzten Änderung wird geschrieben (`canvas/document.ts`). */
const SAVE_DELAY_MS = 500
const HASH = 'h1'
const TEXT = JSON.stringify({
  nodes: [
    { id: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50, text: 'Eins' },
    { id: 'b', type: 'text', x: 300, y: 0, width: 100, height: 50, text: 'Zwei' }
  ],
  edges: []
})
const FileSearchStub = defineComponent({
  name: 'FileSearch',
  emits: ['close', 'open'],
  setup:
    (_props, { emit }) =>
    () =>
      h('button', { class: 'pick', onClick: () => emit('open', 'v/Notizen/neu.md') }, 'wählen')
})

/** Jede Ansicht hängt am Fenster (Tasten) und an der Fake-API; keine darf in den nächsten Test hineinwirken. */
const opened: { unmount(): void }[] = []

/** Antwortet auf die Rückfrage der App (`editing.ask`) mit dieser Wahl; gibt die Frage zurück. */
async function answerAsk(choice: string): Promise<NonNullable<ReturnType<typeof useEditingStore>['asking']>> {
  const editing = useEditingStore()
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  const asked = editing.asking!
  asked.resolve(choice === 'cancel' ? asked.cancelId : choice)
  return asked
}

interface Options {
  path?: string
  pane?: string
  active?: boolean
  text?: string | null
  save?: (input: {
    path: string
    baseHash: string
    text: string
    create?: boolean | undefined
  }) => Promise<CanvasSaveResult>
}

async function open({ path = 'plan.canvas', pane = 'p1', active = true, text = TEXT, save }: Options = {}) {
  const mounted = mountWithApp(CanvasView, {
    props: { path, pane, active },
    api: { canvas: { save: save ?? (() => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' })) } },
    stubs: { FileSearch: FileSearchStub },
    attach: true
  })
  const update = async (
    state: Parameters<typeof mounted.api.emit<'canvas.update'>>[1]['state'],
    slot = pane,
    from = path
  ) => {
    mounted.api.emit('canvas.update', { slot, path: from, state })
    await flushPromises()
  }
  if (text !== null) await update({ kind: 'text', text, hash: HASH })
  const vueFlow = () => mounted.wrapper.getComponent({ name: 'VueFlow' })
  opened.push(mounted.wrapper)
  return { ...mounted, update, vueFlow }
}

/** Der Text, den die Ansicht zuletzt zum Schreiben gab. */
function written(api: Awaited<ReturnType<typeof open>>['api']): {
  nodes: { id: string; [k: string]: unknown }[]
  edges: { id: string; [k: string]: unknown }[]
} {
  const calls = api.canvas.save.mock.calls
  return JSON.parse(calls[calls.length - 1]![0].text)
}

const press = (key: string, init: KeyboardEventInit = {}) =>
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))

beforeEach(() => {
  flow.selectedNodes.value = []
  flow.selectedEdges.value = []
  flow.store.dimensions = { width: 0, height: 0 }
  // happy-dom legt nichts aus; die Ansicht gilt als sichtbar, wenn sie Rechtecke hat.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList)
})
afterEach(() => {
  for (const wrapper of opened.splice(0)) wrapper.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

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
    it('behält die Vorschau einer Datei, wenn das Ereignis der nächsten eintrifft (technik/122)', async () => {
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
