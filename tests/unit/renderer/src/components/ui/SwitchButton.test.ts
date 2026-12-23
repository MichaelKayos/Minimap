import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import SwitchButton from '@src/renderer/src/components/ui/SwitchButton.vue'

type Props = { on: boolean; label: string; name?: string; detail?: string; disabled?: boolean }

function mountSwitch(props: Props) {
  return mountWithApp(SwitchButton, { props }).wrapper
}

describe('SwitchButton', () => {
  it('ist ein Schalter mit Wort daneben; aria-checked sagt, ob er an ist', () => {
    const off = mountSwitch({ on: false, label: 'Autopilot', name: 'Alpha' })
    const button = off.get('button[role="switch"]')
    expect(button.attributes('aria-checked')).toBe('false')
    expect(button.attributes('aria-label')).toBe('Autopilot Alpha')
    expect(button.text()).toBe('Autopilot')
    expect(button.classes()).not.toContain('on')

    const on = mountSwitch({ on: true, label: 'Autopilot' })
    expect(on.get('button').attributes('aria-checked')).toBe('true')
    expect(on.get('button').attributes('aria-label')).toBe('Autopilot')
    expect(on.get('button').classes()).toContain('on')
  })

  it('zeigt das Detail neben dem Wort und nennt es im Namen', () => {
    const wrapper = mountSwitch({ on: false, label: 'Autopilot', name: 'Welt', detail: '1/8' })
    expect(wrapper.get('.detail').text()).toBe('1/8')
    expect(wrapper.get('button').attributes('aria-label')).toBe('Autopilot Welt 1/8')
  })

  it('meldet beim Klick den neuen Wert', async () => {
    const wrapper = mountSwitch({ on: false, label: 'Autopilot' })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([[true]])
    await wrapper.setProps({ on: true })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([[true], [false]])
  })

  it('schaltet mit der Leertaste genau einmal, auch wenn sie gehalten wird', async () => {
    const wrapper = mountSwitch({ on: true, label: 'Autopilot' })
    const button = wrapper.get('button')
    await button.trigger('keydown', { key: ' ' })
    await button.trigger('keydown', { key: ' ', repeat: true })
    expect(wrapper.emitted('toggle')).toEqual([[false]])
  })

  it('gesperrt meldet er nichts', async () => {
    const wrapper = mountSwitch({ on: false, label: 'Autopilot', disabled: true })
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    await button.trigger('click')
    await button.trigger('keydown', { key: ' ' })
    expect(wrapper.emitted('toggle')).toBeUndefined()
  })

  it('nimmt an die Farbe angehakter Kästchen, nicht die des Hauptknopfs (DESIGN.md)', async () => {
    const source = (await import('@src/renderer/src/components/ui/SwitchButton.vue?raw')).default
    expect(source).not.toMatch(/--primary-fill|--on-primary/)
    expect(source).toMatch(/\.on \.track \{[^}]*var\(--accent\)/)
    expect(source).toMatch(/\.on \.knob \{[^}]*var\(--on-accent\)/)
  })
})
