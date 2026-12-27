import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import RemoteControl from '@src/renderer/src/components/sessions/RemoteControl.vue'

it('startet erst nach dem Klick und meldet das Handy unabhängig vom Chat ab', async () => {
  const remote = vi.fn().mockResolvedValue({ reason: 'off' })
  const { wrapper } = mountWithApp(RemoteControl, { attach: true, api: { native: { remote } } })
  try {
    await flushPromises()
    await wrapper.get('[title="Remote Control"]').trigger('click')
    await flushPromises()
    expect(remote.mock.calls.every(([request]) => request.inspect)).toBe(true)
    remote.mockResolvedValueOnce({ url: 'https://example.test', code: '123456', remembered: false })
    await wrapper.get('.remote button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('123 456')
    await wrapper.get('.remote button').trigger('click')
    await flushPromises()
    expect(remote).toHaveBeenLastCalledWith({ enabled: false })
    expect(wrapper.text()).not.toContain('123 456')
  } finally {
    wrapper.unmount()
  }
})
