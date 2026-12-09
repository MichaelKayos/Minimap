import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../mount'
import { openView } from '../../../builders'
import { useDialogsStore } from '../../../../../src/renderer/src/stores/dialogs'
import { useDragStore } from '../../../../../src/renderer/src/stores/drag'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'
import EmptyPane from '../../../../../src/renderer/src/components/EmptyPane.vue'

/** Eine Datei in `p1`, rechts daneben das leere Feld `p2`, aktiv ist `p1`. */
function mountEmpty() {
  const mounted = mountWithApp(EmptyPane, { props: { pane: 'p2' } })
  const mainView = useViewStore()
  mainView.set(openView({ kind: 'file', path: 'a.md' }))
  mainView.dispatch({ type: 'split', edge: 'right' })
  mainView.activate('p1')
  return { ...mounted, mainView }
}

describe('EmptyPane (app-rahmen/38)', () => {
  it('fragt, was hier stehen soll, mit drei Wegen; die Kopfzeile nennt das leere Feld', async () => {
    const { wrapper } = mountEmpty()
    await wrapper.vm.$nextTick()
    expect(wrapper.get('h1').text()).toBe('Leeres Feld')
    expect(wrapper.get('.question').text()).toBe('Was soll hier stehen?')
    expect(wrapper.findAll('.choices button').map((button) => button.text())).toEqual(['Session wählen', 'Neue Session', 'Datei wählen'])
    expect(wrapper.get('button.close-pane').attributes('aria-label')).toBe('Feld schließen')
  })

  it('„Session wählen“ öffnet das Raster-Popup für dieses Feld und macht es aktiv', async () => {
    const { wrapper, mainView } = mountEmpty()
    await wrapper.get('button.choose-session').trigger('click')
    expect(mainView.activePane).toBe('p2')
    expect(useDragStore().pickerFor).toEqual({ pane: 'p2', mode: 'into' })
  })

  it('„Datei wählen“ öffnet die Dateisuche mit diesem Feld als Ziel', async () => {
    const { wrapper, mainView } = mountEmpty()
    await wrapper.get('button.choose-file').trigger('click')
    expect(mainView.activePane).toBe('p2')
    expect(useDialogsStore().searchOpen).toBe(true)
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
    mainView.dispatch({ type: 'close', pane: 'p1' })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('button.close-pane').exists()).toBe(false)
  })
})
