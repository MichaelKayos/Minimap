import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import { startFileDrag, startSessionDrag } from '@src/renderer/src/explorer/file-drag'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useViewStore } from '@src/renderer/src/stores/view'
import EdgeDropZones from '@src/renderer/src/components/frame/EdgeDropZones.vue'
import PaneDropZones from '@src/renderer/src/components/frame/PaneDropZones.vue'
import { sid } from '@tests/fakes/session-id'

function mountZones(component: typeof EdgeDropZones | typeof PaneDropZones) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const dragStore = useDragStore()
  const mainView = useViewStore()
  void mainView.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'a.md' }) })
  const hoverEdge = vi.spyOn(dragStore, 'hoverEdge').mockImplementation(() => {})
  const dropAtEdge = vi.spyOn(dragStore, 'dropAtEdge').mockImplementation(() => {})
  const fileDragEnded = vi.spyOn(dragStore, 'fileDragEnded').mockImplementation(() => {})
  const { wrapper } = mountWithApp(component, { pinia, props: { pane: 'p1' } as never })
  return { wrapper, dragStore, mainView, hoverEdge, dropAtEdge, fileDragEnded }
}

function drag(
  type: string,
  target: Element,
  data: DataTransfer,
  at: { clientX?: number; clientY?: number } = {}
): DragEvent {
  const event = new DragEvent(type, { bubbles: true, cancelable: true })
  // happy-dom übernimmt `dataTransfer` und die Lage nicht aus den Angaben.
  Object.defineProperty(event, 'dataTransfer', { value: data })
  for (const [key, value] of Object.entries(at)) Object.defineProperty(event, key, { value })
  target.dispatchEvent(event)
  return event
}

function fileData(kind: 'file' | 'folder' = 'file'): DataTransfer {
  const data = new DataTransfer()
  startFileDrag(data, '@src/a.ts', 'src/a.ts', kind)
  return data
}

describe('PaneDropZones: die vier Randzonen eines Feldes (app-rahmen/38)', () => {
  it('oben, unten, links und rechts je eine Zone, ohne Vorschau, solange nichts darüber schwebt', () => {
    const { wrapper } = mountZones(PaneDropZones)
    expect(wrapper.findAll('.zone').map((zone) => zone.attributes('data-zone'))).toEqual([
      'left',
      'right',
      'top',
      'bottom'
    ])
    expect(wrapper.find('.zone-target').exists()).toBe(false)
  })

  it('nimmt eine Datei aus dem Baum an: kopieren, die Zone wird zum Ziel dieses Feldes', () => {
    const { wrapper, hoverEdge } = mountZones(PaneDropZones)
    const data = fileData()
    const event = drag('dragover', wrapper.get('.zone.left').element, data)
    expect(event.defaultPrevented).toBe(true)
    expect(data.dropEffect).toBe('copy')
    expect(hoverEdge).toHaveBeenCalledWith({ pane: 'p1', edge: 'left' })
    drag('dragenter', wrapper.get('.zone.bottom').element, data)
    expect(hoverEdge).toHaveBeenLastCalledWith({ pane: 'p1', edge: 'bottom' })
  })

  it('eine Session aus dem Popup wird verschoben', () => {
    const { wrapper, dragStore } = mountZones(PaneDropZones)
    dragStore.dragging = 'session'
    const data = new DataTransfer()
    startSessionDrag(data, sid('s1'))
    drag('dragover', wrapper.get('.zone.top').element, data)
    expect(data.dropEffect).toBe('move')
  })

  it('einen Ordner oder fremde Daten nimmt sie nicht an', () => {
    const { wrapper, hoverEdge } = mountZones(PaneDropZones)
    expect(drag('dragover', wrapper.get('.zone.left').element, fileData('folder')).defaultPrevented).toBe(false)
    const foreign = new DataTransfer()
    foreign.setData('text/plain', 'hallo')
    expect(drag('dragover', wrapper.get('.zone.left').element, foreign).defaultPrevented).toBe(false)
    expect(hoverEdge).not.toHaveBeenCalled()
  })

  it('zeigt die Vorschau an der Seite, über der etwas schwebt, und gibt sie beim Verlassen frei', async () => {
    const { wrapper, mainView, hoverEdge } = mountZones(PaneDropZones)
    mainView.hover({ pane: 'p1', edge: 'bottom' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.zone-target').attributes('data-target')).toBe('bottom')
    expect(wrapper.get('.zone-target').text()).toBe('Unten öffnen')
    mainView.hover({ pane: 'p2', edge: 'left' })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.zone-target').exists()).toBe(false)
    mainView.hover({ pane: 'p1', edge: 'left' })
    await wrapper.vm.$nextTick()

    drag('dragleave', wrapper.get('.zone.right').element, fileData())
    expect(hoverEdge).not.toHaveBeenCalled()
    drag('dragleave', wrapper.get('.zone.left').element, fileData())
    expect(hoverEdge).toHaveBeenCalledWith(undefined)
  })

  it('beim Loslassen öffnet sich Datei oder Session an dieser Seite des Feldes', () => {
    const { wrapper, dropAtEdge } = mountZones(PaneDropZones)
    const event = drag('drop', wrapper.get('.zone.right').element, fileData())
    expect(event.defaultPrevented).toBe(true)
    expect(dropAtEdge).toHaveBeenCalledWith({ pane: 'p1', edge: 'right' }, { path: 'src/a.ts' })

    const session = new DataTransfer()
    startSessionDrag(session, sid('s1'))
    drag('drop', wrapper.get('.zone.top').element, session)
    expect(dropAtEdge).toHaveBeenLastCalledWith({ pane: 'p1', edge: 'top' }, { sessionId: 's1' })
  })

  it('kommt der Zug nicht aus diesem Fenster, endet das Ziehen ohne Öffnen', () => {
    const { wrapper, dropAtEdge, fileDragEnded } = mountZones(PaneDropZones)
    const stale = fileData()
    // Ein neuerer Zug ersetzt die Marke: Die alte gilt nicht mehr.
    fileData()
    drag('drop', wrapper.get('.zone.left').element, stale)
    expect(dropAtEdge).not.toHaveBeenCalled()
    expect(fileDragEnded).toHaveBeenCalled()
  })
})

describe('EdgeDropZones: der äußere Rand des Hauptbereichs (app-rahmen/38)', () => {
  /** Der Hauptbereich ist 1000 × 600 px groß und liegt links oben. */
  function sized() {
    const mounted = mountZones(EdgeDropZones)
    const layer = mounted.wrapper.get('.outer-edges').element as HTMLElement
    layer.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      width: 1000,
      height: 600,
      right: 1000,
      bottom: 600,
      toJSON: () => ({})
    })
    Object.defineProperty(layer, 'clientWidth', { value: 1000 })
    Object.defineProperty(layer, 'clientHeight', { value: 600 })
    return mounted
  }

  it('an allen vier Seiten ein Streifen', () => {
    const { wrapper } = sized()
    expect(wrapper.findAll('.outer').map((strip) => strip.attributes('data-outer'))).toEqual([
      'left',
      'right',
      'top',
      'bottom'
    ])
  })

  it('in einer Ecke gilt der nähere Rand', () => {
    const { wrapper, hoverEdge } = sized()
    drag('dragover', wrapper.get('.outer.top').element, fileData(), { clientX: 5, clientY: 20 })
    expect(hoverEdge).toHaveBeenLastCalledWith({ pane: 'root', edge: 'left' })
    drag('dragover', wrapper.get('.outer.top').element, fileData(), { clientX: 500, clientY: 4 })
    expect(hoverEdge).toHaveBeenLastCalledWith({ pane: 'root', edge: 'top' })
  })

  it('die Vorschau zeigt den Anteil, den das neue Feld bekäme: ohne Teilung die Hälfte', async () => {
    const { wrapper, mainView } = sized()
    mainView.hover({ pane: 'root', edge: 'right' })
    await wrapper.vm.$nextTick()
    const target = wrapper.get('.edge-target')
    expect(target.attributes('data-target')).toBe('outer-right')
    expect(target.attributes('style')).toContain('left: 500px')
    expect(target.text()).toBe('Ganz rechts öffnen, über die ganze Höhe')
  })

  it('bei schon geteilter Wurzel derselben Richtung einen gleichen Anteil', async () => {
    const { wrapper, mainView } = sized()
    void mainView.navigate({ type: 'split', edge: 'right' })
    void mainView.navigate({ type: 'split', edge: 'right' })
    mainView.hover({ pane: 'root', edge: 'left' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.edge-target').attributes('style')).toContain('width: 250px')
  })

  it('beim Loslassen öffnet sich der Inhalt am äußeren Rand', () => {
    const { wrapper, dropAtEdge } = sized()
    drag('drop', wrapper.get('.outer.bottom').element, fileData(), { clientX: 500, clientY: 590 })
    expect(dropAtEdge).toHaveBeenCalledWith({ pane: 'root', edge: 'bottom' }, { path: 'src/a.ts' })
  })
})
