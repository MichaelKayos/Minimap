import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../mount'
import { drop, whole } from '../../../../../src/renderer/src/split-view'
import { useTerminalsStore } from '../../../../../src/renderer/src/stores/terminals'
import SplitSessionButton from '../../../../../src/renderer/src/components/SplitSessionButton.vue'

function mountButton(props: { disabled?: boolean } = {}) {
  const mounted = mountWithApp(SplitSessionButton, { props })
  const terminals = useTerminalsStore()
  terminals.activeId = 'a'
  return { ...mounted, terminals }
}

describe('SplitSessionButton', () => {
  it('öffnet das Popup mit dem Raster', async () => {
    const { wrapper, terminals } = mountButton()
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Daneben')
    expect(button.attributes('aria-haspopup')).toBe('dialog')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.attributes('aria-disabled')).toBeUndefined()
    await button.trigger('click')
    expect(terminals.picker).toBe('open')
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
  })

  it('ist bei zwei Hälften nur „aria-disabled“ und nennt den Grund', async () => {
    const { wrapper, terminals } = mountButton()
    terminals.splitView = drop(whole, 'right', { kind: 'file', path: 'a.md' })
    await wrapper.vm.$nextTick()
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBe('Es sind bereits zwei Hälften geöffnet.')
    const reason = wrapper.get('.visually-hidden')
    expect(reason.text()).toBe('Es sind bereits zwei Hälften geöffnet.')
    expect(button.attributes('aria-describedby')).toBe(reason.attributes('id'))
  })

  it('öffnet bei zwei Hälften kein Popup', async () => {
    const { wrapper, terminals } = mountButton()
    terminals.splitView = drop(whole, 'right', { kind: 'file', path: 'a.md' })
    await wrapper.vm.$nextTick()
    await wrapper.get('button').trigger('click')
    expect(terminals.picker).toBe('closed')
  })

  it('ist ohne Session ausgegraut', () => {
    const { wrapper } = mountButton({ disabled: true })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.visually-hidden').exists()).toBe(false)
  })
})
