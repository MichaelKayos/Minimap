// Lädt der Teil mit dem Whiteboard nicht (app-whiteboards/02), darf die App nicht gesperrt bleiben.
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import App from '@src/renderer/src/App.vue'
import { useWhiteboardStore } from '@src/renderer/src/stores/whiteboard'

vi.mock('@src/renderer/src/components/whiteboard/WhiteboardHost.vue', () => {
  throw new Error('Teil fehlt')
})
enableAutoUnmount(afterEach)

it('lädt das Whiteboard nicht, geht es wieder aus, und die App bleibt bedienbar', async () => {
  const environment = { name: 'Nordlicht', path: '/p/Nordlicht' }
  const { wrapper } = mountWithApp(App, {
    attach: true,
    stubs: { EnvironmentView: defineComponent(() => () => h('input')), ProjectSetup: true },
    api: {
      app: {
        environment: () => Promise.resolve(environment),
        claudeStatus: () => Promise.resolve({ state: 'ok' as const })
      },
      environments: { recent: () => Promise.resolve([]) },
      sessions: { overviews: () => Promise.resolve({}) }
    }
  })
  await flushPromises()
  const store = useWhiteboardStore()
  store.openBlank()
  expect(store.blocking).toBe(true)
  await vi.waitFor(() => expect(store.shown).toBe(false))
  await flushPromises()
  expect(wrapper.get<HTMLElement>('.app-view').element.inert).toBe(false)
})
