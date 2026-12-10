/**
 * „Gestartet aus“: welche Session eine andere mit `claude --bg` gestartet hat.
 * Das Transkript der startenden Session nennt die ersten acht Ziffern der ID
 * der gestarteten (`backgrounded · b2818665`). Gefundene Paare bleiben in
 * `userData/started-from.json`, auch wenn das Transkript später fehlt.
 * Startet die Desktop-App eine Session (`start_session`), vermerkt Claude Code die
 * startende in der ersten Zeile des Transkripts der neuen (`derived-from`, `launch`).
 * Dieser Vermerk gilt vor dem Schluss aus `backgrounded`. Die Zuordnung selbst
 * ist rein und steht in `src/shared/sessions/started-from.ts`.
 */
import * as v from 'valibot'
import { matchStarts, type StartCandidate, type StartedFromPairs } from '../../shared/sessions/started-from'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { TranscriptIndex } from '../ports/claude-data'
import { sessionIdFrom } from '../../shared/brands'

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

interface StartedFromStore {
  pairs(): StartedFromPairs
  /** Merkt neue Paare. `true`, wenn etwas dazukam. Schreibt nur dann. */
  add(found: StartedFromPairs): boolean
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
      let next: StartedFromPairs = {}
      // Erst nach dem Schreiben im Speicher: Schlägt es fehl, versucht es der nächste Fund erneut.
      data.update(APP_FILES.startedFrom, () => {
        next = Object.fromEntries([...rest, ...fresh].slice(-kept))
        return next
      })
      pairs = next
      return true
    }
  }
}

/**
 * Sucht in den Transkripten im Hintergrund nach Starts und meldet es über
 * `found`, sobald ein neues Paar dazukam. Ein Lauf zugleich.
 */
export function createStartedFromScanner(
  store: StartedFromStore,
  found: () => void,
  onError: (error: unknown) => void
) {
  let running = false
  // Wartende Anfragen je Transkript-Index (je Ordner), damit keine eine andere verdrängt.
  const waiting = new Map<TranscriptIndex, StartCandidate[]>()

  async function scan(candidates: StartCandidate[], transcripts: TranscriptIndex): Promise<void> {
    const read = candidates.map(async ({ id, ids }) => {
      const known = ids.map((entry) => entry.id)
      const [starts, from] = await Promise.all([transcripts.startedSessionsOf(known), transcripts.launchedFrom(known)])
      return { id, starts, from }
    })
    const sessions = await Promise.all(read)
    // Was Claude Code selbst vermerkt, gilt vor dem, was die App aus `backgrounded` schließt.
    const launched = sessions.flatMap(({ id, from }) => (from && from !== id ? [[id, from] as const] : []))
    if (store.add({ ...matchStarts(sessions, candidates), ...Object.fromEntries(launched) })) found()
  }

  function request(candidates: StartCandidate[], transcripts: TranscriptIndex): void {
    if (running) {
      waiting.set(transcripts, candidates)
      return
    }
    running = true
    scan(candidates, transcripts)
      .catch(onError)
      .finally(() => {
        running = false
        const next = waiting.entries().next()
        if (next.done) return
        const [index, queued] = next.value
        waiting.delete(index)
        request(queued, index)
      })
  }

  return { request }
}
