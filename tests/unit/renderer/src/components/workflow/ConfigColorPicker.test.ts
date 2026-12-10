import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { columnColors } from '../../../../../../src/shared/workflow/model'
import ConfigColorPicker from '../../../../../../src/renderer/src/components/workflow/ConfigColorPicker.vue'

function mountPicker(color: (typeof columnColors)[number] = 'slate') {
  return mountWithApp(ConfigColorPicker, {
    props: { color, label: 'Farbe der Spalte 1: Schiefer', groupLabel: 'Farbe der Spalte 1' },
    attach: true
  })
}

const radios = (wrapper: ReturnType<typeof mountPicker>['wrapper']) => wrapper.findAll('input[type="radio"]')

describe('ConfigColorPicker', () => {
  it('zeigt ein Farbfeld als Knopf mit Namen und der Farbklasse', () => {
    const { wrapper } = mountPicker('teal')
    const button = wrapper.get('button.swatch-button')
    expect(button.attributes('aria-label')).toBe('Farbe der Spalte 1: Schiefer')
    expect(button.classes()).toContain('stage-teal')
    expect(button.attributes('popovertarget')).toBe(wrapper.get('[popover]').attributes('id'))
    wrapper.unmount()
  })

  it('bietet jeden Ton als Radiogruppe an und wählt den gültigen vor', () => {
    const { wrapper } = mountPicker('teal')
    expect(wrapper.get('[role="radiogroup"]').attributes('aria-label')).toBe('Farbe der Spalte 1')
    expect(radios(wrapper).map((r) => (r.element as HTMLInputElement).value)).toEqual([...columnColors])
    expect(
      radios(wrapper)
        .filter((r) => (r.element as HTMLInputElement).checked)
        .map((r) => (r.element as HTMLInputElement).value)
    ).toEqual(['teal'])
    wrapper.unmount()
  })

  it('meldet einen gewählten Ton', async () => {
    const { wrapper } = mountPicker('slate')
    await radios(wrapper)[1]!.setValue()
    expect(wrapper.emitted('change')).toEqual([[columnColors[1]]])
    wrapper.unmount()
  })

  it('wählt mit Enter oder Leertaste und geht zurück zum Knopf; auf dem gewählten Ton meldet es nichts', async () => {
    const { wrapper } = mountPicker('slate')
    // happy-dom kennt `hidePopover` nicht.
    const hide = vi.fn()
    ;(wrapper.get('[popover]').element as HTMLElement & { hidePopover: () => void }).hidePopover = hide
    await radios(wrapper)[0]!.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(hide).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(wrapper.get('button.swatch-button').element)
    await radios(wrapper)[2]!.trigger('keydown', { key: ' ' })
    expect(wrapper.emitted('change')).toEqual([[columnColors[2]]])
    expect(hide).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  describe('Platzierung', () => {
    afterEach(() => vi.unstubAllGlobals())

    const rect = (r: { top: number; bottom: number; right: number; height?: number }) => () =>
      ({
        ...r,
        left: 0,
        width: 28,
        height: r.height ?? r.bottom - r.top,
        x: 0,
        y: r.top,
        toJSON: () => ({})
      }) as DOMRect

    async function open(support: boolean, button: Parameters<typeof rect>[0], popoverHeight: number) {
      vi.stubGlobal('CSS', { supports: () => support })
      vi.stubGlobal('innerHeight', 600)
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 })
      const { wrapper } = mountPicker()
      wrapper.get('button.swatch-button').element.getBoundingClientRect = rect(button)
      const box = wrapper.get('[popover]').element as HTMLElement
      box.getBoundingClientRect = rect({ top: 0, bottom: popoverHeight, right: 0 })
      box.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'open' }))
      await wrapper.vm.$nextTick()
      return { wrapper, box }
    }

    it('steht ohne anchor-name rechtsbündig unter dem Knopf', async () => {
      const { wrapper, box } = await open(false, { top: 100, bottom: 128, right: 300 }, 200)
      expect(box.style.top).toBe('132px')
      expect(box.style.right).toBe('700px')
      wrapper.unmount()
    })

    it('klappt ohne anchor-name nach oben, wenn unten kein Platz ist', async () => {
      const { wrapper, box } = await open(false, { top: 500, bottom: 528, right: 300 }, 200)
      expect(box.style.top).toBe('296px')
      expect(box.style.right).toBe('700px')
      wrapper.unmount()
    })

    it('setzt mit anchor-name keine Position', async () => {
      const { wrapper, box } = await open(true, { top: 100, bottom: 128, right: 300 }, 200)
      expect([box.style.top, box.style.right, box.style.margin]).toEqual(['', '', ''])
      wrapper.unmount()
    })
  })
})
