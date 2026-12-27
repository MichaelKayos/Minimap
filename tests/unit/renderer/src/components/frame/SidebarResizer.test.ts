import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { describe, expect, it, vi } from 'vitest'
import SidebarResizer from '@src/renderer/src/components/frame/SidebarResizer.vue'
import { mountWithApp } from '@tests/unit/mount'

describe('SidebarResizer', () => {
  it('ändert die Breite über Pfeiltasten und setzt sie mit Enter zurück', async () => {
    const { wrapper } = mountWithApp(SidebarResizer, {
      props: {
        right: true,
        label: 'Breite',
        title: 'Breite ändern',
        valueText: (px: number) => `${px} px`
      }
    })
    const right = useSidebarStore().right
    const save = vi.spyOn(right, 'save')
    const saveSoon = vi.spyOn(right, 'saveSoon')
    const handle = wrapper.get('[role="separator"]')
    expect(handle.attributes('aria-controls')).toBe('environment-right-sidebar')

    await handle.trigger('keydown', { key: 'ArrowLeft' })
    expect(saveSoon).toHaveBeenCalledTimes(1)

    await handle.trigger('keydown', { key: 'Enter' })
    expect(save).toHaveBeenCalledWith(252)

    await handle.trigger('keydown', { key: 'a' })
    expect(save).toHaveBeenCalledTimes(1)
    expect(saveSoon).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
