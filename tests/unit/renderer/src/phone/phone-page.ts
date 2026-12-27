/** Die Handyseite im Test: öffnen, klicken und warten, bis nichts mehr unterwegs ist. Braucht nachgestellte Zeitgeber. */
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { vi } from 'vitest'
import PhoneApp from '@src/renderer/src/phone/PhoneApp.vue'
import { connectionKey, createConnection } from '@src/renderer/src/phone/composables/use-connection'
import { createNotifications, notificationsKey } from '@src/renderer/src/phone/composables/use-notifications'

/** Alles, was unterwegs ist, samt der gelesenen Ströme. */
export async function settle(ms = 0): Promise<void> {
  for (let round = 0; round < 6; round++) await flushPromises()
  await vi.advanceTimersByTimeAsync(ms)
  for (let round = 0; round < 6; round++) await flushPromises()
}

/** Ein schmaler Bildschirm: Das Geöffnete verdeckt die Liste. */
export function narrow(): void {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
}

/** `code`: aus dem QR-Code; mit `ask` fragt die Seite erst, wie auf dem iPhone. */
export async function openPage(code = '', ask = false): Promise<VueWrapper> {
  const connection = createConnection('profil')
  const notifications = createNotifications(() => 'Meldung')
  void connection.start({ code, ask })
  const wrapper = mount(PhoneApp, {
    attachTo: document.body,
    global: { provide: { [connectionKey as symbol]: connection, [notificationsKey as symbol]: notifications } }
  })
  await settle()
  return wrapper
}
/** Mit dem Zugang, den der nachgestellte Rechner kennt (`fake-computer.ts`). */
export function pairedPage(token = 'zugang'): Promise<VueWrapper> {
  localStorage.setItem('minimap-profil', token)
  return openPage()
}
export const button = (page: VueWrapper, text: string) => {
  const found = page.findAll('button').find((item) => item.text() === text)
  if (!found) throw new Error(`Kein Knopf „${text}“: ${page.text()}`)
  return found
}
export async function click(page: VueWrapper, text: string): Promise<void> {
  await button(page, text).trigger('click')
  await settle()
}
export async function open(page: VueWrapper): Promise<void> {
  await page.get('.row-button').trigger('click')
  await settle()
}
