/**
 * Meldet auf dem Handy, dass eine Session dich braucht, solange die Seite offen ist. Die Meldung nennt keine Inhalte;
 * sie trägt nur die Kennung, zu der ein Tipp führt (`use-notice.ts`).
 * Ohne vertrauenswürdiges Zertifikat gibt es keinen Service Worker und damit keine Meldungen.
 */
import { inject, ref, type InjectionKey } from 'vue'
import { noticeOf, type NoticeKind } from '../notice'
import { storedNotifies, storeNotifies } from '../token-store'

export function createNotifications(text: () => string) {
  const available = ref(false)
  const checked = ref(false)
  const on = ref(false)
  /** Der Browser erlaubt keine Meldungen, obwohl sie jemand wollte. */
  const denied = ref(false)
  const known = new Set<string>()

  async function register(): Promise<void> {
    const worker =
      'serviceWorker' in navigator && (await navigator.serviceWorker.register('/worker.js').catch(() => undefined))
    available.value = !!worker && 'Notification' in window
    checked.value = true
    // iOS lädt die Seite oft neu: Die Wahl gilt weiter, solange der Browser sie erlaubt.
    on.value = available.value && storedNotifies() && Notification.permission === 'granted'
  }

  async function toggle(next: boolean): Promise<void> {
    on.value = next && (await Notification.requestPermission().catch(() => 'denied')) === 'granted'
    denied.value = next && !on.value
    storeNotifies(on.value)
  }

  async function show(open: string): Promise<void> {
    const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined)
    await registration?.showNotification('Minimap', { body: text(), tag: 'minimap', data: open }).catch(() => undefined)
  }

  /** `seen` hat eine Ansicht gerade gelesen, `waiting` davon warten: Jede Session meldet sich je Wartezeit einmal. */
  function report(seen: readonly string[], waiting: readonly string[], kind: NoticeKind = 'session'): void {
    const fresh = waiting.find((id) => !known.has(id))
    for (const id of seen) known.delete(id)
    for (const id of waiting) known.add(id)
    if (fresh !== undefined && on.value) void show(noticeOf(kind, fresh))
  }

  return { available, checked, on, denied, register, toggle, report }
}

type Notifications = ReturnType<typeof createNotifications>
export const notificationsKey: InjectionKey<Notifications> = Symbol('notifications')

export function useNotifications(): Notifications {
  const notifications = inject(notificationsKey)
  if (!notifications) throw new Error('Keine Meldungen: main.ts stellt sie bereit.')
  return notifications
}
