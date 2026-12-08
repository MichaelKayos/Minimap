import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../../tests/unit/mount'
import { columnColors } from '../../../../shared/workflow/model'
import ConfigColorPicker from './ConfigColorPicker.vue'

function mountPicker(color: (typeof columnColors)[number] = 'slate') {
  return mountWithApp(ConfigColorPicker, { props: { color, label: 'Farbe der Spalte 1: Schiefer', groupLabel: 'Farbe der Spalte 1' }, attach: true })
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
    expect(radios(wrapper).filter((r) => (r.element as HTMLInputElement).checked).map((r) => (r.element as HTMLInputElement).value)).toEqual(['teal'])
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
})
