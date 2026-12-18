import { Notification } from 'electron'

/** Titel und Text eines Hinweises des Systems, fertig aus dem Katalog dessen, der ihn zeigt. */
interface SystemNotice {
  title: string
  body: string
}

/**
 * Ein stiller Hinweis des Systems (erweiterungen/08: ohne Wissen über Erweiterungen; die Inbox nennt darin nur einen
 * Zähler, weil die Plattform den Text auf dem Sperrbildschirm zeigen kann).
 */
export function showSystemNotice({ title, body }: SystemNotice): void {
  try {
    if (!Notification.isSupported()) return
    new Notification({ title, body, silent: true }).show()
  } catch {
    // Ohne Hinweise des Systems bleibt die App vollständig nutzbar.
  }
}
