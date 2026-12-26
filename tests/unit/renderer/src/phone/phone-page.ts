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

/** Der Platz des Verlaufs ändert sich erst mit `resize`, etwa durch die Tastatur; happy-dom kennt keine Höhen. */
export function stubResize(): { resize(): void } {
  const observers = new Set<() => void>()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly report: () => void
      constructor(report: () => void) {
        this.report = report
      }
      observe(): void {
        observers.add(this.report)
      }
      unobserve(): void {}
      disconnect(): void {
        observers.delete(this.report)
      }
    }
  )
  return { resize: () => observers.forEach((report) => report()) }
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
/** Ein Reiter; an ihm kann noch stehen, wie viele dich brauchen. */
export async function openTab(page: VueWrapper, name: string): Promise<void> {
  await page
    .findAll('nav.tabs button')
    .find((item) => item.text().startsWith(name))
    ?.trigger('click')
  await settle()
}
/** In einem neuen Tab, mit dem Zugang, den der nachgestellte Rechner kennt (`fake-computer.ts`), bei den Chats; `openPage` lädt neu. */
export async function pairedPage(token = 'zugang'): Promise<VueWrapper> {
  sessionStorage.clear()
  history.replaceState(null, '')
  localStorage.setItem('minimap-profil', token)
  return await openPage()
}
/** Ein Knopf mit diesem Wort; ein Zeichen ohne Text trägt es als Namen. */
export const button = (page: VueWrapper, text: string) => {
  const found = page.findAll('button').find((item) => (item.text() || item.attributes('aria-label')) === text)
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
