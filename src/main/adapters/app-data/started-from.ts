import type { StartedFromStore } from '../../ports/session-origins'
import * as v from 'valibot'
import type { StartedFromPairs } from '../../../shared/sessions/started-from'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { sessionIdFrom } from '../../../shared/brands'

/** So viele Paare bleiben gespeichert. Die ältesten fallen weg. */
const STARTED_FROM_KEPT = 2000

/** Die gespeicherte Datei: ein Objekt, kein Array; alles andere gilt als leer. */
const storedPairsSchema = v.fallback(
  v.pipe(
    // `v.record` nähme auch ein Array (nach seinen Indizes); ein gespeichertes Array gilt wie bisher als leer.
    v.custom<unknown>((stored) => !Array.isArray(stored)),
    v.record(v.string(), v.unknown())
  ),
  {}
)

/** Die gespeicherten Paare; ein Wert, der keine ID ist, fällt weg. */
export function pairsFrom(stored: unknown): StartedFromPairs {
  const pairs: StartedFromPairs = {}
  for (const [child, parent] of Object.entries(v.parse(storedPairsSchema, stored))) {
    const parentId = sessionIdFrom(parent)
    if (parentId) pairs[child] = parentId
  }
  return pairs
}

/**
 * Gibt es die Datei nicht oder enthält sie kein JSON, beginnt der Speicher leer.
 * Ist sie nur gerade nicht lesbar, bleibt sie unberührt: `pairs()` ist dann leer,
 * `add` schreibt nichts, und der nächste Aufruf liest erneut.
 */
export function createStartedFromStore(data: AppData, kept = STARTED_FROM_KEPT): StartedFromStore {
  let pairs: StartedFromPairs | undefined

  function load(): StartedFromPairs | undefined {
    if (pairs) return pairs
    let stored: unknown
    try {
      stored = data.read(APP_FILES.startedFrom)
    } catch {
      // Der Port wirft, wenn die Datei nicht lesbar ist (`AppData.read`): Nicht lesbar heißt nicht leer.
      return undefined
    }
    pairs = pairsFrom(stored)
    return pairs
  }

  return {
    pairs: () => load() ?? {},
    add(found) {
      const known = load()
      if (!known) return false
      const fresh = Object.entries(found).filter(([child, parent]) => known[child] !== parent)
      if (!fresh.length) return false
      // Neu Gefundenes ans Ende, damit das Kürzen zuerst die ältesten Paare trifft.
      const rest = Object.entries(known).filter(([child]) => !fresh.some(([key]) => key === child))
      const next = Object.fromEntries([...rest, ...fresh].slice(-kept))
      let saved = false
      try {
        data.update(APP_FILES.startedFrom, () => {
          saved = true
          return next
        })
      } catch {
        return { reason: 'storage' }
      }
      if (!saved) return { reason: 'storage' }
      pairs = next
      return true
    }
  }
}
