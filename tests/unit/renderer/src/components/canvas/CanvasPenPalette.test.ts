import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import CanvasPenPalette from '@src/renderer/src/components/canvas/CanvasPenPalette.vue'
import { useCanvasPensStore } from '@src/renderer/src/stores/canvas-pens'

function open() {
  const mounted = mountWithApp(CanvasPenPalette, { props: { open: true }, attach: true })
  const { wrapper } = mounted
  const panel = () => wrapper.get('[role="dialog"][aria-label="Stift einstellen"]')
  const byText = (text: string) =>
    panel()
      .findAll('button')
      .find((b) => b.text() === text)!
  return { wrapper, panel, byText, pens: useCanvasPensStore() }
}

describe('Stiftpalette (whiteboard-canvas/03)', () => {
  it('bietet zehn Farben, eigene Farbe, Dicke, Deckkraft und vier Spitzen', async () => {
    const { wrapper, panel, byText, pens } = open()
    expect(panel().findAll('.ink-colors button')).toHaveLength(10)
    expect(
      panel()
        .findAll('.ink-tips button')
        .map((b) => b.text())
    ).toEqual(['Rund', 'Flach', 'Auslaufend', 'Schräg'])
    await panel().get('[aria-label="Rot"]').trigger('click')
    await panel().get('input[type="color"]').setValue('#123456')
    await panel().findAll('input[type="range"]')[0]!.setValue('12')
    await panel().findAll('input[type="range"]')[1]!.setValue('40')
    await byText('Schräg').trigger('click')
    expect(pens.style).toEqual({ color: '#123456', width: 12, opacity: 40, tip: 'chisel' })
    expect(wrapper.get('[role="toolbar"]').text()).toContain('Stift · 12 px')
    wrapper.unmount()
  })

  it('zeigt den Strich in der Vorschau mit dem Stil des Werkzeugs', async () => {
    const { panel, byText } = open()
    const sample = () => panel().get('.ink-sample path')
    expect(sample().attributes('stroke-width')).toBe('4')
    await byText('Textmarker').trigger('click')
    expect(sample().attributes('stroke-linecap')).toBe('butt')
    expect(sample().attributes('opacity')).toBe('0.42')
    await byText('Pinsel').trigger('click')
    expect(sample().attributes()).toMatchObject({ fill: '#47d7c1', d: expect.stringMatching(/Z$/) })
  })

  it('zeigt beim Radierer keine Einstellungen und meldet Fertig', async () => {
    const { wrapper, panel, byText } = open()
    await byText('Radierer').trigger('click')
    await flushPromises()
    expect(panel().find('.ink-sample').exists()).toBe(false)
    expect(wrapper.get('[role="toolbar"]').text()).toContain('Radierer')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Fertig')!
      .trigger('click')
    expect(wrapper.emitted('done')).toHaveLength(1)
  })
})
