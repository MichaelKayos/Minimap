/**
 * Aktivitätsgrenzen der Interaktionsgäste (Ticket 09, Q39, sicherheit.md
 * „Eingaben, CPU-Zeit, Seitengröße und Anzahl aktiver Gäste messen“): Ein Gast,
 * dessen Fläche verborgen ist, wird nach `GUEST_IDLE_MS` entladen; über
 * `MAX_LIVE_GUESTS` lebenden Gästen weicht vor dem nächsten der am längsten
 * verborgene. Ein gezeigter Gast weicht nie. Entladen schließt nur den Gast:
 * Der Checkpoint bleibt, die Frage bleibt unberührt, kein Agent startet.
 *
 * Gemessen in agent-driven-interactions/09 (Windows, unter Last, Eigenschaft
 * `interaktionsgast-checkpoint`): Ein Gast ist ein eigener Renderer mit rund
 * 105 MB Working Set (25 MB privat); vier lebende Gäste kosten so rund 420 MB.
 * Ein neuer Gast mit dem größten Checkpoint steht nach rund 4 s (Partition,
 * Stand, Laden): Darum entlädt der Rahmen erst nach Minuten der Verborgenheit,
 * nicht beim ersten Verbergen. Eine hängende Seite endet in rund 0,2 s.
 */
import type { InteractionId } from '../../shared/interactions/ids'

/** So lange darf ein Gast verborgen leben, bevor der Rahmen ihn entlädt. */
export const GUEST_IDLE_MS = 5 * 60_000

/** So viele Gäste leben höchstens zugleich, solange verborgene weichen können. */
export const MAX_LIVE_GUESTS = 4

export function createGuestActivity(unload: (id: InteractionId) => void, now: () => number) {
  /** Seit wann die Fläche eines Gastes verborgen ist, mit dem Zeitgeber fürs Entladen. */
  const hidden = new Map<InteractionId, { since: number; timer: ReturnType<typeof setTimeout> }>()

  function forget(id: InteractionId): void {
    const entry = hidden.get(id)
    if (entry) clearTimeout(entry.timer)
    hidden.delete(id)
  }

  return {
    /** Die Fläche des Gastes ist gezeigt oder verborgen. */
    placed(id: InteractionId, visible: boolean): void {
      if (visible) return forget(id)
      if (hidden.has(id)) return
      const timer = setTimeout(() => {
        hidden.delete(id)
        unload(id)
      }, GUEST_IDLE_MS)
      hidden.set(id, { since: now(), timer })
    },
    /** Der Gast endete; seine Zeit läuft nicht weiter. */
    forget,
    /** Welche Gäste vor einem weiteren weichen: die am längsten verborgenen, bis Platz ist. */
    roomFor(live: number): InteractionId[] {
      const over = live + 1 - MAX_LIVE_GUESTS
      if (over <= 0) return []
      return [...hidden]
        .sort(([, a], [, b]) => a.since - b.since)
        .slice(0, over)
        .map(([id]) => id)
    },
    dispose(): void {
      for (const id of [...hidden.keys()]) forget(id)
    }
  }
}
