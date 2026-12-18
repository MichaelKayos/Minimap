/**
 * „Gestartet aus“, der reine Teil (architecture/44): welche Session eine andere mit
 * `claude --bg` gestartet hat, aus dem, was die Transkripte nennen. Das
 * Transkript der startenden Session nennt die ersten acht Ziffern der ID der
 * gestarteten (`backgrounded · b2818665`). Lesen, Speichern und die Suche im
 * Hintergrund stehen in `src/main/sessions/started-from.ts`.
 */
import type { SessionId } from '../brands'
import { sessionByAnyId, type Session } from '../session'

/**
 * Ein Start mit `claude --bg`, wie ihn das Transkript der startenden Session
 * zeigt. Die Form entspricht `StartedSession` aus `src/main/ports/claude-data.ts`.
 */
interface StartSighting {
  /** Die ersten acht Hex-Ziffern der ID der gestarteten Session. */
  attachId: string
  /** Zeitpunkt des Aufrufs, in Millisekunden seit 1970. */
  commandAt?: number | undefined
  /** Zeitpunkt der Antwort. */
  resultAt?: number | undefined
}

/** Der Aufruf kann kurz vor dem Anlegen der Session liegen, die Antwort danach. */
const BEFORE_COMMAND_MS = 10_000
const AFTER_RESULT_MS = 60_000

/** Nach der ID der gestarteten Session ihre Elternsession (zur Zeit des Fundes die heutige ID). */
export type StartedFromPairs = Record<string, SessionId>

/** Eine Session der Umgebung mit allen IDs, unter denen sie lief. */
export interface StartCandidate {
  /** Die heutige ID. */
  id: SessionId
  /** Die heutige und die früheren IDs, mit dem Anlegezeitpunkt, wenn er bekannt ist. */
  ids: { id: SessionId; createdAt?: number | undefined }[]
}

function fitsTime(createdAt: number | undefined, start: StartSighting): boolean {
  if (createdAt === undefined) return true
  const { commandAt, resultAt } = start
  if (commandAt !== undefined && createdAt < commandAt - BEFORE_COMMAND_MS) return false
  return resultAt === undefined || createdAt <= resultAt + AFTER_RESULT_MS
}

function isStartOf(child: StartCandidate, start: StartSighting): boolean {
  return child.ids.some(
    ({ id, createdAt }) => id.toLowerCase().startsWith(start.attachId) && fitsTime(createdAt, start)
  )
}

interface StartingSession {
  id: SessionId
  starts: StartSighting[]
}

/** Ein mögliches Paar mit dem Zeitpunkt des Starts: der Aufruf, sonst die Antwort. */
interface Match {
  child: SessionId
  parent: SessionId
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
  const best = new Map<SessionId, { parent: SessionId; at: number }>()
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
