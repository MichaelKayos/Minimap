/**
 * „Gestartet aus“: welche Session eine andere mit `claude --bg` gestartet hat.
 * Das Transkript der startenden Session nennt die ersten acht Ziffern der ID
 * der gestarteten (`backgrounded · b2818665`). Gefundene Paare bleiben in
 * `userData/started-from.json`, auch wenn das Transkript später fehlt.
 * Startet die Desktop-App eine Session (`start_session`), vermerkt Claude Code die
 * startende in der ersten Zeile des Transkripts der neuen (`derived-from`, `launch`).
 * Dieser Vermerk gilt vor dem Schluss aus `backgrounded`.
 */
import { sessionByAnyId, type Session } from '../../shared/session'
import { asObject } from '../../shared/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { StartedSession, TranscriptIndex } from '../ports/claude-data'

/** So viele Paare bleiben gespeichert. Die ältesten fallen weg. */
const STARTED_FROM_KEPT = 2000
/** Der Aufruf kann kurz vor dem Anlegen der Session liegen, die Antwort danach. */
const BEFORE_COMMAND_MS = 10_000
const AFTER_RESULT_MS = 60_000

/** Nach der ID der gestarteten Session ihre Elternsession (zur Zeit des Fundes die heutige ID). */
export type StartedFromPairs = Record<string, string>

/** Eine Session der Umgebung mit allen IDs, unter denen sie lief. */
export interface StartCandidate {
  /** Die heutige ID. */
  id: string
  /** Die heutige und die früheren IDs, mit dem Anlegezeitpunkt, wenn er bekannt ist. */
  ids: { id: string; createdAt?: number | undefined }[]
}

function fitsTime(createdAt: number | undefined, start: StartedSession): boolean {
  if (createdAt === undefined) return true
  const { commandAt, resultAt } = start
  if (commandAt !== undefined && createdAt < commandAt - BEFORE_COMMAND_MS) return false
  return resultAt === undefined || createdAt <= resultAt + AFTER_RESULT_MS
}

function isStartOf(child: StartCandidate, start: StartedSession): boolean {
  return child.ids.some(
    ({ id, createdAt }) => id.toLowerCase().startsWith(start.attachId) && fitsTime(createdAt, start)
  )
}

interface StartingSession {
  id: string
  starts: StartedSession[]
}

/** Ein mögliches Paar mit dem Zeitpunkt des Starts: der Aufruf, sonst die Antwort. */
interface Match {
  child: string
  parent: string
  at: number
}

/** Alle möglichen Paare, je startende Session, je Start, je Kandidat. */
function possibleMatches(parents: StartingSession[], children: StartCandidate[]): Match[] {
  return parents.flatMap((parent) =>
    parent.starts.flatMap((start) => {
      const at = start.commandAt ?? start.resultAt ?? -Infinity
      return children
        .filter((child) => child.id !== parent.id && isStartOf(child, start))
        .map((child) => ({ child: child.id, parent: parent.id, at }))
    })
  )
}

/**
 * Nach der heutigen ID der gestarteten Session die der startenden. Melden mehrere
 * Sessions denselben Start, gilt der späteste Aufruf: Startet eine Session eine
 * andere (`claude -p …`), die erst `claude --bg` aufruft, steht die Zeile
 * `backgrounded` auch in der Antwort an die äußere. Bei gleichem Zeitpunkt gilt
 * der zuerst gefundene.
 */
export function matchStarts(parents: StartingSession[], children: StartCandidate[]): StartedFromPairs {
  const best = new Map<string, { parent: string; at: number }>()
  for (const { child, parent, at } of possibleMatches(parents, children)) {
    const known = best.get(child)
    if (!known || at > known.at) best.set(child, { parent, at })
  }
  return Object.fromEntries([...best].map(([child, { parent }]) => [child, parent]))
}

/** Setzt `startedFrom`, wo die Elternsession in der Liste steht. */
export function withStartedFrom(sessions: Session[], pairs: StartedFromPairs): Session[] {
  return sessions.map((session) => {
    const parentId = [session.id, ...(session.replaces ?? [])].map((id) => pairs[id]).find(Boolean)
    const parent = parentId ? sessionByAnyId(sessions, parentId) : undefined
    return parent && parent.id !== session.id ? { ...session, startedFrom: parent.id } : session
  })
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
    if (!pairs) {
      const loaded: StartedFromPairs = {}
      try {
        for (const [child, parent] of Object.entries(asObject(data.read(APP_FILES.startedFrom)))) {
          if (typeof parent === 'string') loaded[child] = parent
        }
      } catch {
        return undefined
      }
      pairs = loaded
    }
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
      // Erst nach dem Schreiben im Speicher: Schlägt es fehl, versucht es der nächste Fund erneut.
      data.replace(APP_FILES.startedFrom, next)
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
