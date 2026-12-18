import type { InboxCoordinator } from './coordinator'
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { InboxDelivery } from './delivery-service'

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
  data: AppData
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
  const waiting = new Map<AbsolutePath, { coordinator: InboxCoordinator; live: () => boolean }>()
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
  function saved(id: string) {
    const record = data.readChecked(APP_FILES.inboxBackground)
    if (!record.ok) return undefined
    if (record.value === undefined) return false
    return v.is(v.literal(true), record.value[id])
  }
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
        data.setKey(APP_FILES.inboxBackground, id, requested)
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
      if (enabled === undefined) waiting.set(context, { coordinator, live })
      return 'unavailable'
    }
    const result = await coordinator.run(context, async ({ root, id }) =>
      live() ? apply(root, id, enabled) : ('unavailable' as const)
    )
    return typeof result === 'string' ? result : 'unavailable'
  }
  /** Das Symbol steht jetzt (app-rahmen/81): die frühen Anfragen offener Fenster erneut stellen. */
  function trayArrived() {
    const early = [...waiting]
    waiting.clear()
    for (const [context, { coordinator, live }] of early) if (live()) void change(coordinator, context, live)
  }
  function dispose() {
    closed = true
    waiting.clear()
    for (const entry of entries.values()) entry.subscription.dispose()
    entries.clear()
    redraw()
  }
  return { apply, change, trayArrived, active: () => entries.size > 0, dispose }
}

export type InboxBackground = ReturnType<typeof createInboxBackground>
