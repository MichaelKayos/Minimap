import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { startFileDrag, startSessionDrag } from '../../../../../../src/renderer/src/explorer/file-drag'
import { useDragStore } from '../../../../../../src/renderer/src/stores/drag'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import EdgeDropZones from '../../../../../../src/renderer/src/components/frame/EdgeDropZones.vue'

function zones() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const dragStore = useDragStore()
  const mainView = useViewStore()
  const hoverEdge = vi.spyOn(dragStore, 'hoverEdge').mockImplementation(() => {})
  const dropAtEdge = vi.spyOn(dragStore, 'dropAtEdge').mockImplementation(() => {})
  const fileDragEnded = vi.spyOn(dragStore, 'fileDragEnded').mockImplementation(() => {})
  const { wrapper } = mountWithApp(EdgeDropZones, { pinia })
  return { wrapper, dragStore, mainView, hoverEdge, dropAtEdge, fileDragEnded }
}

function drag(type: string, target: Element, data: DataTransfer): DragEvent {
  const event = new DragEvent(type, { bubbles: true, cancelable: true })
  // happy-dom übernimmt `dataTransfer` nicht aus den Angaben.
  Object.defineProperty(event, 'dataTransfer', { value: data })
  target.dispatchEvent(event)
  return event
}

function fileData(kind: 'file' | 'folder' = 'file'): DataTransfer {
  const data = new DataTransfer()
  startFileDrag(data, '@src/a.ts', 'src/a.ts', kind)
  return data
}

describe('EdgeDropZones', () => {
  it('zeigt links und rechts je eine Zone, ohne Beschriftung, solange nichts darüber schwebt', () => {
    const { wrapper } = zones()
    expect(wrapper.findAll('.zone').map((zone) => zone.attributes('data-zone'))).toEqual(['left', 'right'])
    expect(wrapper.find('.label').exists()).toBe(false)
  })

  it('nimmt eine Datei aus dem Baum an: kopieren, die Zone wird zum Ziel', () => {
    const { wrapper, hoverEdge } = zones()
    const data = fileData()
    const event = drag('dragover', wrapper.get('.zone.left').element, data)
    expect(event.defaultPrevented).toBe(true)
    expect(data.dropEffect).toBe('copy')
    expect(hoverEdge).toHaveBeenCalledWith('left')
    drag('dragenter', wrapper.get('.zone.right').element, data)
    expect(hoverEdge).toHaveBeenLastCalledWith('right')
  })

  it('eine Session aus dem Popup wird verschoben', () => {
    const { wrapper, dragStore } = zones()
    dragStore.dragging = 'session'
    const data = new DataTransfer()
    startSessionDrag(data, 's1')
    drag('dragover', wrapper.get('.zone.right').element, data)
    expect(data.dropEffect).toBe('move')
  })

  it('einen Ordner oder fremde Daten nimmt sie nicht an', () => {
    const { wrapper, hoverEdge } = zones()
    expect(drag('dragover', wrapper.get('.zone.left').element, fileData('folder')).defaultPrevented).toBe(false)
    const foreign = new DataTransfer()
    foreign.setData('text/plain', 'hallo')
    expect(drag('dragover', wrapper.get('.zone.left').element, foreign).defaultPrevented).toBe(false)
    expect(hoverEdge).not.toHaveBeenCalled()
  })

  it('markiert die Zone, über der etwas schwebt, und gibt sie beim Verlassen frei', async () => {
    const { wrapper, mainView, hoverEdge } = zones()
    mainView.hover('left')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.zone.left').classes()).toContain('target')
    expect(wrapper.get('.zone.left .label').text()).toBe('Hier öffnen')
    expect(wrapper.get('.zone.right').classes()).not.toContain('target')

    drag('dragleave', wrapper.get('.zone.right').element, fileData())
    expect(hoverEdge).not.toHaveBeenCalled()
    drag('dragleave', wrapper.get('.zone.left').element, fileData())
    expect(hoverEdge).toHaveBeenCalledWith(undefined)
  })

  it('beim Loslassen öffnet sich Datei oder Session in dieser Hälfte', () => {
    const { wrapper, dropAtEdge } = zones()
    const event = drag('drop', wrapper.get('.zone.right').element, fileData())
    expect(event.defaultPrevented).toBe(true)
    expect(dropAtEdge).toHaveBeenCalledWith('right', { path: 'src/a.ts' })

    const session = new DataTransfer()
    startSessionDrag(session, 's1')
    drag('drop', wrapper.get('.zone.left').element, session)
    expect(dropAtEdge).toHaveBeenLastCalledWith('left', { sessionId: 's1' })
  })

  it('kommt der Zug nicht aus diesem Fenster, endet das Ziehen ohne Öffnen', () => {
    const { wrapper, dropAtEdge, fileDragEnded } = zones()
    const stale = fileData()
    // Ein neuerer Zug ersetzt die Marke: Die alte gilt nicht mehr.
    fileData()
    drag('drop', wrapper.get('.zone.left').element, stale)
    expect(dropAtEdge).not.toHaveBeenCalled()
    expect(fileDragEnded).toHaveBeenCalled()
  })
})
