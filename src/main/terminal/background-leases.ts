/**
 * Sessions, an denen gerade Arbeit im Hintergrund läuft (aus `terminals.ts`
 * gelöst): Solange eine reserviert ist, hängt sie niemand an, setzt sie fort
 * oder beendet sie.
 */
import type { SessionId } from '../../shared/brands'

export function createBackgroundLeases() {
  const leased = new Set<SessionId>()
  return {
    has: (id: SessionId): boolean => leased.has(id),
    /** `work` mit reservierter Session, wenn sie frei ist (`free`); sonst `undefined` ohne Arbeit. */
    async run<T>(id: SessionId, free: () => boolean, work: () => Promise<T>): Promise<T | undefined> {
      if (leased.has(id) || !free()) return undefined
      leased.add(id)
      try {
        return await work()
      } finally {
        leased.delete(id)
      }
    }
  }
}
