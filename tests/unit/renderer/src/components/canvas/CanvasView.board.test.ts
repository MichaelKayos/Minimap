import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasSaveResult } from '@src/shared/canvas/model'
import CanvasView from '@src/renderer/src/components/canvas/CanvasView.vue'
import { HASH, SAVE_DELAY_MS, TEXT, useCanvasView } from './CanvasView.testutil'

// Ein Board der Bibliothek: randlose Fläche, Werkzeuge links, Schnellaktionen und Inspektor (whiteboard-canvas/07).

const flow = await vi.hoisted(async () => (await import('./xyflow-stub.testutil')).flowState())
vi.mock('@xyflow/vue', async () => (await import('./xyflow-stub.testutil')).xyflowModule(flow))
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

useCanvasView(flow)

/** Jedes Board gibt sein Dokument wieder frei; sonst teilte der nächste Fall es. */
const boards: { unmount(): void }[] = []
afterEach(() => {
  for (const wrapper of boards.splice(0)) wrapper.unmount()
})

const FileSearchStub = defineComponent({ name: 'FileSearch', setup: () => () => h('div', { class: 'file-search' }) })

async function openBoard(text = TEXT) {
  const save = vi.fn(() => Promise.resolve<CanvasSaveResult>({ kind: 'saved', hash: 'h2' }))
  const mounted = mountWithApp(CanvasView, {
    props: { path: 'plan.canvas', scope: 'project', active: true, name: 'Release planen', headingId: 'kopf' },
    // Ein Board im Projekt schreibt wie die Vorschau über die Canvas des Projekts.
    api: { canvas: { save } },
    stubs: { FileSearch: FileSearchStub },
    attach: true
  })
  boards.push(mounted.wrapper)
  mounted.api.emit('whiteboardLibrary.update', {
    scope: 'project',
    path: 'plan.canvas',
    state: { kind: 'text', text, hash: HASH }
  })
  await flushPromises()
  return { ...mounted, save: mounted.api.canvas.save, vueFlow: () => mounted.wrapper.getComponent({ name: 'VueFlow' }) }
}

const select = async (...ids: string[]) => {
  flow.selectedNodes.value = ids.map((id) => ({ id }))
  await flushPromises()
}

/** Wählt im offenen Kontextmenü einen Eintrag. */
async function choose(wrapper: Awaited<ReturnType<typeof openBoard>>['wrapper'], label: string): Promise<void> {
  const item = wrapper.findAll('[role="menuitem"]').find((entry) => entry.text() === label)
  expect(item, label).toBeDefined()
  await item!.trigger('click')
  await flushPromises()
}

describe('CanvasView als Board', () => {
  it('zeigt oben links Boardname und „Inhalt“, links senkrecht die Zeichenwerkzeuge, keine Leiste der Vorschau', async () => {
    const { wrapper } = await openBoard()
    expect(wrapper.get('h1#kopf').text()).toBe('Release planen')
    const tools = wrapper.get('[role="toolbar"][aria-label="Zeichenwerkzeuge"]')
    expect(tools.attributes('aria-orientation')).toBe('vertical')
    expect(tools.findAll('button').map((b) => b.attributes('aria-label'))).toEqual([
      'Auswahl',
      'Text',
      'Datei',
      'Link',
      'Gruppe',
      'Haftnotiz',
      'Zeichnen',
      'Rückgängig',
      'Wiederholen'
    ])
    expect(wrapper.find('[aria-label="Canvas bearbeiten"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Zurück"]').exists()).toBe(false)

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Inhalt')!
      .trigger('click')
    expect(wrapper.find('.file-search').exists()).toBe(true)
  })

  it('zeigt die Schnellaktionen nur an einer Auswahl; Anklicken öffnet keinen Inspektor', async () => {
    const { wrapper } = await openBoard()
    expect(wrapper.find('[aria-label="Schnellbearbeitung"]').exists()).toBe(false)
    await select('a')
    expect(wrapper.find('[aria-label="Schnellbearbeitung"]').exists()).toBe(true)
    expect(wrapper.find('aside.inspector').exists()).toBe(false)
  })

  it('öffnet den Inspektor erst über „Details öffnen“ im Kontextmenü der Karte und folgt der Auswahl', async () => {
    const { wrapper, vueFlow } = await openBoard()
    const event = new MouseEvent('contextmenu', { clientX: 40, clientY: 50, cancelable: true })
    vueFlow().vm.$emit('nodeContextMenu', { event, node: { id: 'a' } })
    await flushPromises()
    expect(event.defaultPrevented).toBe(true)
    expect(flow.selectedNodes.value.map((n) => n.id)).toEqual(['a'])
    expect(wrapper.find('aside.inspector').exists()).toBe(false)

    await choose(wrapper, 'Details öffnen')
    const inspector = wrapper.get('aside.inspector')
    expect(inspector.get('.title').text()).toContain('Eins')
    expect(inspector.get('input[name="x"]').element).toHaveProperty('value', '0')

    await select('b')
    expect(wrapper.get('aside.inspector .title').text()).toContain('Zwei')
  })

  it('übernimmt Position und Größe als Zahlen in die Datei', async () => {
    vi.useFakeTimers()
    const { wrapper, vueFlow, save } = await openBoard()
    vueFlow().vm.$emit('nodeContextMenu', { event: new MouseEvent('contextmenu'), node: { id: 'b' } })
    await flushPromises()
    await choose(wrapper, 'Details öffnen')
    await wrapper.get('aside.inspector input[name="x"]').setValue('320')
    await wrapper.get('aside.inspector input[name="width"]').setValue('10')
    await wrapper.get('aside.inspector form').trigger('submit')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    const text = (save.mock.calls.at(-1) as unknown as [{ text: string }])[0].text
    const node = (JSON.parse(text) as { nodes: { id: string }[] }).nodes.find((n) => n.id === 'b')
    expect(node).toMatchObject({ x: 320, y: 0, width: 40, height: 50 })
  })

  it('zeigt ohne Auswahl über „…“ das Board; Esc schließt den Inspektor', async () => {
    const { wrapper } = await openBoard()
    await wrapper.get('[aria-label="Weitere Aktionen"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[role="menuitem"]').map((entry) => entry.text())).toEqual(['Details öffnen'])
    await choose(wrapper, 'Details öffnen')
    const inspector = wrapper.get('aside.inspector')
    expect(inspector.get('.title').text()).toContain('Release planen')
    expect(inspector.get('dl').text()).toContain('2')
    await inspector.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('aside.inspector').exists()).toBe(false)
  })

  it('zeigt eine Mehrfachauswahl mit ihren Elementen; ein Eintrag wählt nur dieses', async () => {
    const { wrapper } = await openBoard()
    await select('a', 'b')
    await wrapper.get('[aria-label="Weitere Aktionen zur Auswahl"]').trigger('click')
    await flushPromises()
    await choose(wrapper, 'Details öffnen')
    const inspector = wrapper.get('aside.inspector')
    expect(inspector.get('.title').text()).toContain('2 Elemente')
    await inspector
      .findAll('button.action')
      .find((b) => b.text() === 'Zwei')!
      .trigger('click')
    await flushPromises()
    expect(flow.selectedNodes.value.map((n) => n.id)).toEqual(['b'])
  })

  it('„Entfernen“ im Kontextmenü löscht die Auswahl', async () => {
    vi.useFakeTimers()
    const { wrapper, save } = await openBoard()
    await select('a')
    await wrapper.get('[aria-label="Weitere Aktionen zur Auswahl"]').trigger('click')
    await flushPromises()
    await choose(wrapper, 'Entfernen')
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS)
    const text = (save.mock.calls.at(-1) as unknown as [{ text: string }])[0].text
    expect((JSON.parse(text) as { nodes: { id: string }[] }).nodes.map((n) => n.id)).toEqual(['b'])
  })
})

describe('Die gewählte Karte neben dem Inspektor', () => {
  /** Fläche von 600 px; der Inspektor beginnt bei `panel`. */
  async function openDetails(panel: number) {
    flow.setViewport.mockClear()
    const { wrapper } = await openBoard()
    const surface = wrapper.get('.surface').element
    vi.spyOn(surface, 'clientHeight', 'get').mockReturnValue(500)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const inspector = this.classList.contains('inspector')
      return { left: inspector ? panel : 0, right: inspector ? panel + 292 : 600 } as DOMRect
    })
    await select('b')
    await wrapper.get('[aria-label="Weitere Aktionen zur Auswahl"]').trigger('click')
    await flushPromises()
    await choose(wrapper, 'Details öffnen')
  }

  it('rückt unter dem schmalen Inspektor hervor', async () => {
    await openDetails(308)
    // Karte b reicht von 300 bis 400, frei sind 308 px samt 24 px Rand; oben fehlen 24 px.
    expect(flow.setViewport).toHaveBeenCalledExactlyOnceWith({ x: -116, y: 24, zoom: 1 })
  })

  it('bleibt waagerecht stehen, wenn der Inspektor daneben liegt', async () => {
    await openDetails(600)
    expect(flow.setViewport).toHaveBeenCalledExactlyOnceWith({ x: 0, y: 24, zoom: 1 })
  })
})

describe('Erstes Einpassen eines Boards', () => {
  const metadata = { minimap: { version: 1, strokes: [{ id: 's', points: [500, 500, 900, 700], width: 10 }] } }

  it('nur mit Strichen passt es sie ein, sobald die Fläche steht; ein leeres Board bleibt, wo es ist', async () => {
    flow.fitBounds.mockClear()
    const empty = await openBoard(JSON.stringify({ nodes: [], edges: [] }))
    empty.vueFlow().vm.$emit('init')
    expect(flow.fitBounds).not.toHaveBeenCalled()
    boards.splice(0).forEach((wrapper) => wrapper.unmount())
    const { vueFlow } = await openBoard(JSON.stringify({ nodes: [], edges: [], metadata }))
    vueFlow().vm.$emit('init')
    expect(flow.fitBounds).toHaveBeenCalledExactlyOnceWith(
      { x: 495, y: 495, width: 410, height: 210 },
      { padding: expect.objectContaining({ bottom: '24px' }) }
    )
  })

  it('hält links die Werkzeugleiste frei, und Striche zählen mit', async () => {
    flow.fitBounds.mockClear()
    const { vueFlow, wrapper } = await openBoard(JSON.stringify({ ...JSON.parse(TEXT), metadata }))
    vi.spyOn(wrapper.get('.palette').element, 'getBoundingClientRect').mockReturnValue({ right: 54 } as DOMRect)
    vueFlow().vm.$emit('init')
    vueFlow().vm.$emit('nodesInitialized')
    expect(flow.fitBounds).toHaveBeenCalledExactlyOnceWith(
      { x: 0, y: 0, width: 905, height: 705 },
      { padding: expect.objectContaining({ left: '78px' }) }
    )
  })
})
