import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createNotifications } from '@src/renderer/src/phone/composables/use-notifications'

const showNotification = vi.fn(async (_title: string, _options: unknown) => undefined)
function browser(register: () => Promise<unknown>): void {
  vi.stubGlobal('Notification', { requestPermission: async () => 'granted' })
  vi.stubGlobal('navigator', { serviceWorker: { register, getRegistration: async () => ({ showNotification }) } })
}
afterEach(() => {
  vi.unstubAllGlobals()
  showNotification.mockClear()
})

it('meldet jede wartende Session einmal, ohne Inhalt, und erst nach dem Einschalten', async () => {
  browser(async () => ({}))
  const notifications = createNotifications(() => 'Eine Session braucht dich.')
  await notifications.register()
  expect(notifications.available.value).toBe(true)
  notifications.report(['a'], [])
  await notifications.toggle(true)
  notifications.report(['a', 'b'], ['a'])
  notifications.report(['a'], ['a'])
  await flushPromises()
  expect(showNotification.mock.calls).toEqual([['Minimap', { body: 'Eine Session braucht dich.', tag: 'minimap' }]])
  // Erledigt und erneut wartend: eine neue Meldung.
  notifications.report(['a'], [])
  notifications.report(['a'], ['a'])
  await flushPromises()
  expect(showNotification).toHaveBeenCalledTimes(2)
})

it('gibt es nicht ohne Service Worker, etwa bei einem nicht vertrauten Zertifikat', async () => {
  browser(() => Promise.reject(new Error('Zertifikat')))
  const notifications = createNotifications(() => '')
  await notifications.register()
  expect([notifications.checked.value, notifications.available.value]).toEqual([true, false])
})
