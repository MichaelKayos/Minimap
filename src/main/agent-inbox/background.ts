import type { InboxCoordinator } from './coordinator'
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { InboxProfile } from '../ports/inbox-profile'
import type { InboxDelivery } from './delivery-service'
import type { InboxRoot } from './inbox-root'

/** Die Einträge der Inbox im Hintergrund: Zähler für die Zeile mit dem Status. */
export interface AppTrayInbox {
  roots: number
  running: number
  paused: number
}

/**
 * Der Platz der Inbox im Tray der App (ADR 0025, app-rahmen/78): Sie liefert
 * Status und Notstopp zu, `undefined` nimmt beides weg. Ohne Symbol im
 * Statusbereich (`available`) läuft keine Inbox im Hintergrund.
 */
export interface InboxTraySlot {
  available(): boolean
  inbox(entries: (AppTrayInbox & { emergency(): Promise<boolean> }) | undefined): void
}
interface Parts {
  data: InboxProfile
  delivery: Pick<InboxDelivery, 'subscribe' | 'read' | 'emergency' | 'runningCount'>
  tray: InboxTraySlot
}
type Retained = { subscription: Disposable; paused: boolean }
type Status = 'on' | 'off' | 'unavailable'

// Kein Start aus einer gespeicherten Pfadliste. Erst die aktuell bestätigte
// Umgebung liefert ihre lokale Inbox-ID, auch bei mehreren Worktree-Fenstern.
export function createInboxBackground({ data, delivery, tray }: Parts) {
  const entries = new Map<string, Retained>()
  const blocked = new Set<string>()
  /** Fenster, die fragten, bevor das Symbol stand (Linux, DBus): `trayArrived` fragt für sie erneut. */
  const waiting = new Map<AbsolutePath, { live: () => boolean; ask: () => unknown }>()
  let closed = false
  function redraw() {
    if (!entries.size) return tray.inbox(undefined)
    const paused = [...entries.values()].filter((entry) => entry.paused).length
    tray.inbox({ roots: entries.size, running: delivery.runningCount(), paused, emergency })
  }
  async function emergency() {
    if (closed) return false
    const result = await delivery.emergency()
    return 'ok' in result && result.ok
  }
  function detach(id: string) {
    const entry = entries.get(id)
    entries.delete(id)
    entry?.subscription.dispose()
    redraw()
  }
  function retain(root: AbsolutePath, id: string) {
    if (entries.has(id)) return
    const subscription = delivery.subscribe(root, (snapshot) => {
      const entry = entries.get(id)
      if (entry?.subscription !== subscription) return
      entry.paused = snapshot.settings.paused
      redraw()
    })
    const entry = { subscription, paused: false }
    entries.set(id, entry)
    redraw()
    void delivery.read(root).then((snapshot) => {
      if (entries.get(id) !== entry) return
      entry.paused = snapshot.settings.paused
      redraw()
    })
  }
  const saved = (id: string) => data.background(id)
  function apply(root: AbsolutePath, id: string, enabled?: boolean): Status {
    if (closed || !tray.available()) return 'unavailable'
    if (enabled === false) {
      blocked.add(id)
      detach(id)
    }
    try {
      const previous = saved(id)
      if (previous === undefined) return 'unavailable'
      const requested = enabled ?? (previous && !blocked.has(id))
      if (requested !== previous && enabled !== undefined) {
        if (!data.setBackground(id, requested)) return 'unavailable'
        if (saved(id) !== requested) {
          detach(id)
          return 'unavailable'
        }
      }
      if (!requested) return 'off'
      blocked.delete(id)
      retain(root, id)
      return 'on'
    } catch {
      detach(id)
      return 'unavailable'
    }
  }
  async function change(
    coordinator: InboxCoordinator,
    context: AbsolutePath,
    live: () => boolean,
    enabled?: boolean
  ): Promise<Status> {
    if (closed) return 'unavailable'
    if (!tray.available()) {
      // Was `opened` schon vormerkte, kennt seinen Stamm und bleibt.
      if (enabled === undefined && !waiting.has(context))
        waiting.set(context, { live, ask: () => change(coordinator, context, live) })
      return 'unavailable'
    }
    const result = await coordinator.run(context, async ({ root, id }) =>
      live() ? apply(root, id, enabled) : ('unavailable' as const)
    )
    return typeof result === 'string' ? result : 'unavailable'
  }
  /** Ein Fenster zu diesem Stamm ist offen: Mit gespeicherter Einwilligung läuft die Inbox danach weiter. */
  function opened({ context, root, id }: Pick<InboxRoot, 'context' | 'root' | 'id'>, live: () => boolean): void {
    if (closed || !live()) return
    if (tray.available()) apply(root, id)
    else waiting.set(context, { live, ask: () => apply(root, id) })
  }
  /** Das Symbol steht jetzt (app-rahmen/81): die frühen Anfragen offener Fenster erneut stellen. */
  function trayArrived() {
    const early = [...waiting.values()]
    waiting.clear()
    for (const { live, ask } of early) if (live()) void ask()
  }
  function dispose() {
    closed = true
    waiting.clear()
    for (const entry of entries.values()) entry.subscription.dispose()
    entries.clear()
    redraw()
  }
  return { apply, change, opened, trayArrived, active: () => entries.size > 0, dispose }
}

export type InboxBackground = ReturnType<typeof createInboxBackground>
