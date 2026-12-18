import { expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'

const address = 'https://images.example.org/foto.png'
async function open() {
  const api = createFakeApi()
  api.preview.externalImage.mockResolvedValue({
    mimeType: 'image/png',
    data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  })
  const { html } = await renderMarkdownFile('![Fluss](' + address + ')', 'de')
  const { wrapper } = mountWithApp(MarkdownView, {
    api,
    props: { html, context: { profile: 'file', path: 'x.md' } },
    attach: true
  })
  const env = useEnvironmentStore()
  env.environment = { path: '/A', name: 'A' }
  await flushPromises()
  return { wrapper, api, env }
}

it('fragt erst auf Wunsch an und vergisst die Einmalfreigabe nach dem Schließen', async () => {
  const { wrapper, api } = await open()
  try {
    expect(api.preview.externalImage).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('images.example.org')
    await wrapper.get('.remote-once').trigger('click')
    await flushPromises()
    expect(api.preview.externalImage).toHaveBeenCalledExactlyOnceWith({ address, once: true })
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(wrapper.get('img').attributes('src')).toMatch(/^blob:/)
  } finally {
    wrapper.unmount()
  }
  const next = await open()
  expect(next.api.preview.externalImage).not.toHaveBeenCalled()
  next.wrapper.unmount()
})

it('begrenzt dauerhafte Entscheidungen auf die Umgebung und widerruft auch schon sichtbare Bilder', async () => {
  const { wrapper, api, env } = await open()
  try {
    await wrapper.get('.remote-allow').trigger('click')
    await flushPromises()
    expect(useSettingsStore().values.markdownImageAccess).toEqual({ '/A': { 'images.example.org': 'allow' } })
    expect(wrapper.find('img').exists()).toBe(true)
    env.environment = { path: '/B', name: 'B' }
    await flushPromises()
    expect(wrapper.find('img').exists()).toBe(false)
    await wrapper.get('.remote-block').trigger('click')
    expect(api.preview.externalImage).toHaveBeenCalledOnce()
    expect(wrapper.find('.remote-once').exists()).toBe(false)
    await wrapper.get('.remote-revoke').trigger('click')
    env.environment = { path: '/A', name: 'A' }
    await flushPromises()
    expect(wrapper.find('img').exists()).toBe(true)
    await wrapper.get('.remote-revoke').trigger('click')
    await flushPromises()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(useSettingsStore().values.markdownImageAccess).toEqual({})
  } finally {
    wrapper.unmount()
  }
})

it('zeigt eine fremde Weiterleitungsdomain vor ihrer Freigabe', async () => {
  const { wrapper, api } = await open()
  try {
    api.preview.externalImage.mockResolvedValueOnce({ redirect: 'https://anders.example.org/b.png' })
    await wrapper.get('.remote-once').trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('anders.example.org'))
    expect(api.preview.externalImage).toHaveBeenCalledOnce()
    expect(wrapper.find('img').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})
