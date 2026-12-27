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
import { matchStarts, type StartCandidate } from '../../shared/sessions/started-from'
import type { StartedFromStore } from '../ports/session-origins'
import type { TranscriptIndex } from '../ports/claude-data'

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
    const added = store.add({ ...matchStarts(sessions, candidates), ...Object.fromEntries(launched) })
    if (typeof added !== 'boolean') onError(added.reason)
    else if (added) found()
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
