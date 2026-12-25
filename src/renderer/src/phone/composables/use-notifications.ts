/**
 * Meldet auf dem Handy, dass eine Session dich braucht, solange die Seite offen ist. Die Meldung nennt keine Inhalte.
 * Ohne vertrauenswürdiges Zertifikat gibt es keinen Service Worker und damit keine Meldungen.
 */
import { inject, ref, type InjectionKey } from 'vue'

export function createNotifications(text: () => string) {
  const available = ref(false)
  const checked = ref(false)
  const on = ref(false)
  const known = new Set<string>()

  async function register(): Promise<void> {
    const worker =
      'serviceWorker' in navigator && (await navigator.serviceWorker.register('/worker.js').catch(() => undefined))
    available.value = !!worker && 'Notification' in window
    checked.value = true
  }

  async function toggle(next: boolean): Promise<void> {
    on.value = next && (await Notification.requestPermission().catch(() => 'denied')) === 'granted'
  }

  async function show(): Promise<void> {
    const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined)
    await registration?.showNotification('Minimap', { body: text(), tag: 'minimap' }).catch(() => undefined)
  }

  /** `seen` hat eine Ansicht gerade gelesen, `waiting` davon warten: Jede Session meldet sich je Wartezeit einmal. */
  function report(seen: readonly string[], waiting: readonly string[]): void {
    const fresh = waiting.some((id) => !known.has(id))
    for (const id of seen) known.delete(id)
    for (const id of waiting) known.add(id)
    if (fresh && on.value) void show()
  }

  return { available, checked, on, register, toggle, report }
}

type Notifications = ReturnType<typeof createNotifications>
export const notificationsKey: InjectionKey<Notifications> = Symbol('notifications')

export function useNotifications(): Notifications {
  const notifications = inject(notificationsKey)
  if (!notifications) throw new Error('Keine Meldungen: main.ts stellt sie bereit.')
  return notifications
}
