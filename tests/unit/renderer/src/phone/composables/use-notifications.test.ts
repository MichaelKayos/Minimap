import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createNotifications } from '@src/renderer/src/phone/composables/use-notifications'

const showNotification = vi.fn(async (_title: string, _options: unknown) => undefined)
function browser(register: () => Promise<unknown>, permission = 'granted'): void {
  vi.stubGlobal('Notification', { requestPermission: async () => permission, permission })
  vi.stubGlobal('navigator', { serviceWorker: { register, getRegistration: async () => ({ showNotification }) } })
}
afterEach(() => {
  vi.unstubAllGlobals()
  showNotification.mockClear()
  localStorage.clear()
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
  expect(showNotification.mock.calls).toEqual([
    ['Minimap', { body: 'Eine Session braucht dich.', tag: 'minimap', data: 'session=a' }]
  ])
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

it('merkt sich die Wahl über ein Neuladen und sagt, wenn der Browser sie nicht erlaubt', async () => {
  browser(async () => ({}))
  const before = createNotifications(() => '')
  await before.register()
  await before.toggle(true)
  const after = createNotifications(() => '')
  await after.register()
  expect(after.on.value).toBe(true)

  browser(async () => ({}), 'denied')
  const refused = createNotifications(() => '')
  await refused.register()
  expect(refused.on.value).toBe(false)
  await refused.toggle(true)
  expect([refused.on.value, refused.denied.value]).toEqual([false, true])
})
