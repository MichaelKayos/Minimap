import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import BoardNewMenu from '../../../../../../src/renderer/src/components/workflow/BoardNewMenu.vue'

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

function mountMenu(props: { light?: boolean; disabled?: boolean } = {}) {
  const { wrapper } = mountWithApp(BoardNewMenu, {
    props: { light: props.light ?? true, disabled: props.disabled ?? false },
    attach: true
  })
  mounted.push(wrapper)
  return wrapper
}

describe('BoardNewMenu', () => {
  it('links „Neues Ticket“ mit Taste N, hell mit `light`', async () => {
    const wrapper = mountMenu()
    const main = wrapper.get('button.main')
    expect(main.text()).toBe('Neues Ticket')
    expect(main.attributes('aria-keyshortcuts')).toBe('N')
    expect(main.classes()).toContain('primary')
    await main.trigger('click')
    expect(wrapper.emitted('ticket')).toHaveLength(1)
    expect(mountMenu({ light: false }).get('button.main').classes()).not.toContain('primary')
  })

  it('der Pfeil öffnet „Neuer Bug“; die Wahl meldet sich und schließt', async () => {
    const wrapper = mountMenu()
    const more = wrapper.get('button.more')
    expect(more.attributes('aria-label')).toBe('Weitere: Neuer Bug')
    await more.trigger('click')
    expect(more.attributes('aria-expanded')).toBe('true')
    const item = wrapper.get('[role="menuitem"]')
    expect(item.text()).toBe('Neuer Bug')
    await item.trigger('click')
    expect(wrapper.emitted('bug')).toHaveLength(1)
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(more.element)
  })

  it('Tastatur: Pfeil runter öffnet mit Fokus im Menü, Esc schließt und gibt ihn zurück', async () => {
    const wrapper = mountMenu()
    const more = wrapper.get('button.more')
    await more.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[role="menuitem"]').element)
    await wrapper.get('[role="menu"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(more.element)
  })

  it('gesperrt schließt es das Menü', async () => {
    const wrapper = mountMenu()
    await wrapper.get('button.more').trigger('click')
    await wrapper.setProps({ disabled: true })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(wrapper.get('button.main').attributes('disabled')).toBeDefined()
  })
})
