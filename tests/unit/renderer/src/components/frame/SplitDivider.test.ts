import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import SplitDivider from '../../../../../../src/renderer/src/components/frame/SplitDivider.vue'

function mountDivider(left: number) {
  const mounted = mountWithApp(SplitDivider)
  const mainView = useViewStore()
  mainView.set({
    kind: 'open',
    primary: { kind: 'file', path: 'b.md' },
    second: { side: 'right', content: { kind: 'file', path: 'a.md' }, active: 'secondary' }
  })
  mainView.moveDivider(left)
  return { ...mounted, mainView }
}

describe('SplitDivider', () => {
  it('ist ein senkrechter Teiler mit Wert und Grenzen, solange das Fenster breit ist', async () => {
    const { wrapper } = mountDivider(40)
    await wrapper.vm.$nextTick()
    const separator = wrapper.get('[role="separator"]')
    expect(separator.attributes()).toMatchObject({
      tabindex: '0',
      'aria-orientation': 'vertical',
      'aria-label': 'Teiler zwischen den Hälften',
      'aria-valuenow': '40',
      'aria-valuemin': '15',
      'aria-valuemax': '85'
    })
  })

  it('rundet den Wert für Hilfsmittel', async () => {
    const { wrapper } = mountDivider(33.6)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="separator"]').attributes('aria-valuenow')).toBe('34')
  })

  it('bewegt sich mit den Pfeilen um 3 Prozent und nimmt der Taste nicht den Standard, wenn sie nichts tut', async () => {
    const { wrapper, mainView } = mountDivider(50)
    const separator = wrapper.get('[role="separator"]')
    await separator.trigger('keydown', { key: 'ArrowRight' })
    expect(mainView.shares.left).toBe(53)
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    expect(mainView.shares.left).toBe(47)
    expect(wrapper.get('[role="separator"]').attributes('aria-valuenow')).toBe('47')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    separator.element.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
    expect(mainView.shares.left).toBe(47)
  })

  it('springt mit Home und End an die Grenzen und bleibt dort', async () => {
    const { wrapper, mainView } = mountDivider(50)
    const separator = wrapper.get('[role="separator"]')
    await separator.trigger('keydown', { key: 'Home' })
    expect(mainView.shares.left).toBe(15)
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    expect(mainView.shares.left).toBe(15)
    await separator.trigger('keydown', { key: 'End' })
    expect(mainView.shares.left).toBe(85)
    await separator.trigger('keydown', { key: 'ArrowRight' })
    expect(mainView.shares.left).toBe(85)
    expect(wrapper.get('[role="separator"]').attributes('aria-valuenow')).toBe('85')
  })

  it('verhindert den Standard der Tasten, die er bedient', () => {
    const { wrapper } = mountDivider(50)
    const home = new KeyboardEvent('keydown', { key: 'Home', cancelable: true })
    wrapper.get('[role="separator"]').element.dispatchEvent(home)
    expect(home.defaultPrevented).toBe(true)
  })

  it('nimmt dem Klick den Fokus nicht', () => {
    const { wrapper } = mountDivider(50)
    const down = new MouseEvent('mousedown', { cancelable: true, bubbles: true })
    wrapper.get('[role="separator"]').element.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
  })

  it('zeigt beim Ziehen den Schild und die Klasse „moving“, und das Loslassen beendet es', async () => {
    const { wrapper, mainView } = mountDivider(50)
    expect(wrapper.find('.shield').exists()).toBe(false)
    mainView.setDividerMoving(true)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.shield').exists()).toBe(true)
    expect(wrapper.get('[role="separator"]').classes()).toContain('moving')
    await wrapper.get('[role="separator"]').trigger('pointerup')
    expect(mainView.dividerMoving).toBe(false)
    expect(wrapper.find('.shield').exists()).toBe(false)
  })

  it('beendet das Ziehen, wenn die Teilung mitten darin endet', async () => {
    const { wrapper, mainView } = mountDivider(50)
    mainView.setDividerMoving(true)
    wrapper.unmount()
    expect(mainView.dividerMoving).toBe(false)
  })
})
