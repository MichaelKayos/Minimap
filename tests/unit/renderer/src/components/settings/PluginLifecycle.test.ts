/** Zwei Fenster mit je eigener Pinia und den vom Hauptprozess für den jeweiligen Ordner gelieferten Instanzen. */
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import delivery from '@fixtures/erweiterungen/manifeste/gueltig/mit-haupt-faehigkeit.json'
import { contract } from '@src/shared/contract'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SettingsExtensionsGroup from '@src/renderer/src/components/settings/SettingsExtensionsGroup.vue'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

async function openFolder(scope: 'f1' | 'f2', language: 'de' | 'en') {
  const api = createFakeApi()
  const ids = scope === 'f1' ? ['z'] : ['a', 'z']
  api.answer(contract.userExtensions.list, () =>
    ids.map((id) => ({
      id,
      scope,
      place: 'folder' as const,
      state: { kind: 'ready' as const },
      lifecycle: 'ready' as const,
      manifest: { ...delivery, id }
    }))
  )
  api.answer(contract.app.pluginLifecycle, () => [{ id: 'git', lifecycle: 'ready' }])
  const { wrapper, pinia } = mountWithApp(SettingsExtensionsGroup, { api, language, attach: true })
  useSettingsStore(pinia).follow()
  api.emit('settings.changed', { key: 'pluginSwitches', value: { inbox: 'off' } })
  await flushPromises()
  return { wrapper, api }
}

it.each([
  ['f1', 'f2', 'de', 'steht zurück'],
  ['f2', 'f1', 'de', 'steht zurück'],
  ['f1', 'f2', 'en', 'standing by'],
  ['f2', 'f1', 'en', 'standing by']
] as const)('Anbieter und Fokus bei Öffnungsfolge %s, %s auf %s', async (first, second, language, waiting) => {
  const one = await openFolder(first, language)
  const two = await openFolder(second, language)
  const [a, b] = first === 'f1' ? [one, two] : [two, one]
  const winner = '[data-origin="folder"] [data-state="on"] .meta'
  expect(a.wrapper.get(winner).text()).toContain('z.f1')
  expect(b.wrapper.get(winner).text()).toContain('a.f2')
  expect(b.wrapper.get('[data-extension="z"] .state').text()).toContain(waiting)
  a.wrapper.unmount()
  const box = b.wrapper.get<HTMLInputElement>('[data-extension="a"] input').element
  box.focus()
  const change = (a: 'on' | 'off') =>
    b.api.emit('settings.changed', { key: 'pluginSwitches', value: { inbox: 'off', a } })
  change('off')
  await flushPromises()
  expect(b.wrapper.get(winner).text()).toContain('z.f2')
  change('on')
  await flushPromises()
  expect(b.wrapper.findAll(winner)).toHaveLength(1)
  expect(b.wrapper.get(winner).text()).toContain('a.f2')
  expect(document.activeElement).toBe(box)
  expect(b.api.userExtensions.call).not.toHaveBeenCalled()
  b.wrapper.unmount()
})

it('Kern-Hauptteil folgt dem echten Start, Git bleibt fest, ein abgemeldeter Teil verliert seinen Zustand', async () => {
  const { wrapper, api } = await openFolder('f1', 'de')
  const git = wrapper.get('[data-extension="git"]')
  expect(git.find('input').exists()).toBe(false)
  expect(git.get('.state').text()).toBe('fest · Hauptteil startbereit')
  api.emit('app.pluginLifecycleChanged', [{ id: 'git', lifecycle: 'active' }])
  await flushPromises()
  expect(git.get('.state').text()).toBe('fest · Hauptteil aktiv')
  api.emit('app.pluginLifecycleChanged', [])
  await flushPromises()
  expect(git.get('.state').text()).toBe('fest')
  wrapper.unmount()
  expect(api.listeners('app.pluginLifecycleChanged')).toBe(0)
})
