import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { openView } from '@tests/unit/builders'
import { setShare, split, type Layout } from '@src/renderer/src/frame/layout'
import { arrange, type DividerBox } from '@src/renderer/src/sessions/split-view'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import SplitDivider from '@src/renderer/src/components/frame/SplitDivider.vue'

const sharesOf = (layout: Layout | undefined): number[] | undefined =>
  layout?.root.kind === 'split' ? layout.root.shares : undefined

/**
 * Zwei Felder nebeneinander (oder untereinander) in einem Hauptbereich von
 * 1000 × 600 px, der Teiler bei `position` Prozent. Der Teiler bekommt, was
 * `arrange` für ihn berechnet; nach jeder Änderung rechnet `redraw` neu.
 */
function mountDivider(position: number, edge: 'right' | 'bottom' = 'right') {
  const opened = openView({ kind: 'file', path: 'b.md' })
  const layout = setShare(split(opened.layout, 'p1', edge, 'p2', { kind: 'file', path: 'a.md' }), [], 0, position)
  const box = (): DividerBox => arrange(useViewStore().layout!.root, { width: 1000, height: 600 }).dividers[0]!
  const mounted = mountWithApp(SplitDivider, {
    props: { divider: { ...arrange(layout.root, { width: 1000, height: 600 }).dividers[0]! } }
  })
  const mainView = useViewStore()
  void mainView.navigate({ type: 'restore', view: { ...opened, layout } })
  const redraw = () => mounted.wrapper.setProps({ divider: box() })
  return { ...mounted, mainView, redraw, left: () => sharesOf(mainView.layout)![0] }
}

describe('SplitDivider', () => {
  it('ist ein senkrechter Teiler mit Wert und Grenzen aus der Mindestgröße der Nachbarn', () => {
    const { wrapper } = mountDivider(40)
    const separator = wrapper.get('[role="separator"]')
    expect(separator.attributes()).toMatchObject({
      tabindex: '0',
      'aria-orientation': 'vertical',
      'aria-label': 'Teiler zwischen den Feldern',
      'aria-controls': 'workspace-pane-p1',
      'aria-valuenow': '40',
      'aria-valuemin': '24',
      'aria-valuemax': '76'
    })
    expect(separator.attributes('style')).toContain('left: 396px')
  })

  it('zwischen Zeilen liegt er waagerecht, mit der Mindesthöhe von 160 px', () => {
    const { wrapper } = mountDivider(50, 'bottom')
    const separator = wrapper.get('[role="separator"]')
    expect(separator.attributes('aria-orientation')).toBe('horizontal')
    expect(separator.attributes('aria-valuemin')).toBe('27')
    expect(separator.attributes('aria-valuemax')).toBe('73')
  })

  it('rundet den Wert für Hilfsmittel', () => {
    const { wrapper } = mountDivider(33.6)
    expect(wrapper.get('[role="separator"]').attributes('aria-valuenow')).toBe('34')
  })

  it('bewegt sich mit den Pfeilen um 3 Prozent und nimmt der Taste nicht den Standard, wenn sie nichts tut', async () => {
    const { wrapper, left, redraw } = mountDivider(50)
    const separator = wrapper.get('[role="separator"]')
    await separator.trigger('keydown', { key: 'ArrowRight' })
    expect(left()).toBe(53)
    await redraw()
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    await redraw()
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    await redraw()
    expect(left()).toBe(47)
    expect(wrapper.get('[role="separator"]').attributes('aria-valuenow')).toBe('47')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    separator.element.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
    expect(left()).toBe(47)
  })

  it('springt mit Home und End an die Grenzen und bleibt dort', async () => {
    const { wrapper, left, redraw } = mountDivider(50)
    const separator = wrapper.get('[role="separator"]')
    await separator.trigger('keydown', { key: 'Home' })
    expect(left()).toBe(24)
    await redraw()
    await separator.trigger('keydown', { key: 'ArrowLeft' })
    expect(left()).toBe(24)
    await redraw()
    await separator.trigger('keydown', { key: 'End' })
    expect(left()).toBe(76)
    await redraw()
    await separator.trigger('keydown', { key: 'ArrowRight' })
    await redraw()
    expect(left()).toBe(76)
    expect(wrapper.get('[role="separator"]').attributes('aria-valuenow')).toBe('76')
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
    const { wrapper } = mountDivider(50)
    const separator = wrapper.get('[role="separator"]')
    ;(separator.element as HTMLElement).setPointerCapture = () => {}
    expect(wrapper.find('.divider-shield').exists()).toBe(false)
    await separator.trigger('pointerdown', { button: 0, pointerId: 1 })
    expect(useViewPanesStore().dividerMoving).toBe(true)
    expect(wrapper.find('.divider-shield').exists()).toBe(true)
    expect(wrapper.get('[role="separator"]').classes()).toContain('moving')
    await wrapper.get('[role="separator"]').trigger('pointerup')
    expect(useViewPanesStore().dividerMoving).toBe(false)
    expect(wrapper.find('.divider-shield').exists()).toBe(false)
  })

  it('beendet das Ziehen, wenn die Teilung mitten darin endet', async () => {
    const { wrapper } = mountDivider(50)
    const separator = wrapper.get('[role="separator"]')
    ;(separator.element as HTMLElement).setPointerCapture = () => {}
    await separator.trigger('pointerdown', { button: 0, pointerId: 1 })
    wrapper.unmount()
    expect(useViewPanesStore().dividerMoving).toBe(false)
  })
})
