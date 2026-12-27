/**
 * Die Ereignisse zu wartenden Vorkommnissen, solange die App läuft; ihre Nutzlast kommt in keine Ablage. Je Aktivierung:
 * Dasselbe Ereignis kann bei mehreren warten, und jede braucht es bis zu ihrem eigenen Start.
 */
import type { CoreEvent } from '../../../shared/contract/events'
import type { Update } from './events'
import type { Activation } from './storage'

type Waiting = Pick<Activation, 'id' | 'deferred'>

export function createSignals() {
  const known = new Map<string, Map<string, CoreEvent>>()
  return {
    /** Merkt sich, was für diese Aktivierung jetzt wartet. */
    keep({ id, deferred = [] }: Waiting, events: Update['events']) {
      const own = known.get(id) ?? new Map<string, CoreEvent>()
      for (const { key, signal } of events)
        if (signal && deferred.some((item) => item.key === key)) known.set(id, own.set(key, signal))
    },
    of: (id: string, key: string) => known.get(id)?.get(key),
    /** Vergisst, was nicht mehr wartet: gestartet, verfallen, ersetzt oder mit seiner Aktivierung weg. */
    prune(rows: readonly Waiting[]) {
      for (const [id, own] of known) {
        const waiting = new Set(rows.find((row) => row.id === id)?.deferred?.map(({ key }) => key))
        for (const key of own.keys()) if (!waiting.has(key)) own.delete(key)
        if (!own.size) known.delete(id)
      }
    }
  }
}
