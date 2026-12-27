import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import EmptyPane from '@src/renderer/src/components/frame/EmptyPane.vue'

/** Eine Datei in `p1`, rechts daneben das leere Feld `p2`, aktiv ist `p1`. */
function mountEmpty() {
  const mounted = mountWithApp(EmptyPane, { props: { pane: 'p2' } })
  const mainView = useViewStore()
  const mainViewPanes = useViewPanesStore()
  void mainView.navigate({ type: 'restore', view: openView({ kind: 'file', path: 'a.md' }) })
  void mainView.navigate({ type: 'split', edge: 'right' })
  mainViewPanes.activate('p1')
  return { ...mounted, mainView }
}

describe('EmptyPane (app-rahmen/38)', () => {
  it('fragt, was hier stehen soll, mit vier Wegen; die Kopfzeile nennt das leere Feld', async () => {
    const { wrapper } = mountEmpty()
    await wrapper.vm.$nextTick()
    expect(wrapper.get('h1').text()).toBe('Leeres Feld')
    expect(wrapper.get('.question').text()).toBe('Was soll hier stehen?')
    expect(wrapper.findAll('.choices button').map((button) => button.text())).toEqual([
      'Session oder Terminal wählen',
      'Neue Terminal-Session',
      'Neues Terminal',
      'Datei wählen'
    ])
    expect(wrapper.get('button.close-pane').attributes('aria-label')).toBe('Feld schließen')
  })

  it('„Session oder Terminal wählen“ öffnet das Raster-Popup für dieses Feld und macht es aktiv', async () => {
    const { wrapper, mainView } = mountEmpty()
    await wrapper.get('button.choose-session').trigger('click')
    expect(mainView.activePane).toBe('p2')
    expect(useDragStore().pickerFor).toEqual({ pane: 'p2', mode: 'into', owner: mainView.restorations })
  })

  it('„Neues Terminal“ füllt dieses Feld mit einer neuen Shell und macht es aktiv (terminal/42)', async () => {
    const { wrapper, mainView } = mountEmpty()
    await wrapper.get('button.new-terminal-here').trigger('click')
    expect(mainView.activePane).toBe('p2')
    expect(mainView.contentOf('p2')).toEqual({ kind: 'shell', shell: '1' })
    expect(mainView.contentOf('p1')).toEqual({ kind: 'file', path: 'a.md' })
    expect(useShellsStore().shells).toEqual([{ id: '1', state: 'open', connected: false }])
  })

  it('„Datei wählen“ öffnet die Suche mit „Dateien“ und diesem Feld als Ziel (suche/04)', async () => {
    const { wrapper, mainView } = mountEmpty()
    await wrapper.get('button.choose-file').trigger('click')
    expect(mainView.activePane).toBe('p2')
    expect(useDialogsStore().open).toEqual({
      kind: 'app-search',
      tab: 'files',
      target: { pane: 'p2', owner: mainView.restorations }
    })
  })

  it('„Neue Session“ startet in diesem Feld und sagt es, solange es läuft', async () => {
    const { wrapper } = mountEmpty()
    const newSessions = useNewSessionStore()
    const start = vi.spyOn(newSessions, 'startInPane').mockImplementation(async (pane) => {
      newSessions.startingPanes.add(pane)
    })
    await wrapper.get('button.new-session-here').trigger('click')
    expect(start).toHaveBeenCalledWith('p2')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="status"]').text()).toBe('Neue Session startet …')
    expect(wrapper.find('.choices').exists()).toBe(false)
  })

  it('allein ohne ✕', async () => {
    const { wrapper, mainView } = mountEmpty()
    void mainView.navigate({ type: 'close', pane: 'p1' })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('button.close-pane').exists()).toBe(false)
  })

  it('sperrt das Feld im Menü, ersetzt das ✕ durch das Schloss und entsperrt es per Klick', async () => {
    const { wrapper, mainView } = mountEmpty()
    await wrapper.get('button.pane-more').trigger('click')
    const lock = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Feld sperren')
    expect(lock).toBeDefined()
    await lock!.trigger('click')
    expect(wrapper.find('button.close-pane').exists()).toBe(false)
    const unlock = wrapper.get('button.unlock-pane')
    expect(unlock.attributes('aria-label')).toBe('Feld entsperren')
    await mainView.navigate({ type: 'close-pane', pane: 'p2' })
    expect(mainView.panes.map(({ id }) => id)).toEqual(['p1', 'p2'])
    await unlock.trigger('click')
    await wrapper.get('button.close-pane').trigger('click')
    expect(mainView.panes.map(({ id }) => id)).toEqual(['p1'])
    wrapper.unmount()
  })
})

describe('die Kopfzeile als Griff zum Verschieben (app-rahmen/40)', () => {
  /** Ein Ziehen, das an `from` beginnt: erst der Zeiger, dann `dragstart` an der Kopfzeile. */
  function dragFrom(header: Element, from: Element): DragEvent {
    from.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    const event = new DragEvent('dragstart', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: new DataTransfer() })
    header.dispatchEvent(event)
    return event
  }

  it('hat einen Namen und ist ziehbar, sobald es mehr als ein Feld gibt', async () => {
    const { wrapper } = mountEmpty()
    await wrapper.vm.$nextTick()
    const header = wrapper.get('header')
    expect(header.attributes('draggable')).toBe('true')
    expect(header.attributes('role')).toBe('group')
    expect(header.attributes('aria-label')).toBe('Feld verschieben: Kopfzeile auf den Rand eines anderen Feldes ziehen')
  })

  it('die freie Fläche startet das Ziehen, ein Knopf nicht', async () => {
    const { wrapper } = mountEmpty()
    await wrapper.vm.$nextTick()
    const drag = useDragStore()
    const header = wrapper.get('header')
    expect(dragFrom(header.element, wrapper.get('h1').element).defaultPrevented).toBe(false)
    expect(drag.dragging).toBeUndefined()
    drag.fileDragEnded()
    expect(dragFrom(header.element, wrapper.get('button.close-pane').element).defaultPrevented).toBe(true)
  })

  it('beim Ziehen zeigen die anderen Felder ihre Randzonen, danach nicht mehr', async () => {
    vi.useFakeTimers()
    const { wrapper } = mountEmpty()
    await wrapper.vm.$nextTick()
    const drag = useDragStore()
    dragFrom(wrapper.get('header').element, wrapper.get('h1').element)
    vi.advanceTimersByTime(1)
    expect([drag.dragging, drag.draggedPane]).toEqual(['pane', 'p2'])
    await wrapper.get('header').trigger('dragend')
    expect([drag.dragging, drag.draggedPane]).toEqual([undefined, undefined])
    vi.useRealTimers()
  })

  it('allein gibt es keinen Griff', async () => {
    const { wrapper, mainView } = mountEmpty()
    void mainView.navigate({ type: 'close', pane: 'p1' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('header').attributes('draggable')).toBeUndefined()
    expect(wrapper.get('header').attributes('aria-label')).toBeUndefined()
  })
})
