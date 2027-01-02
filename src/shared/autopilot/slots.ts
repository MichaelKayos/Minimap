/**
 * Die Plätze des Autopiloten (always-on-agents/04, Spec Q8, Q43): welche
 * Sessions einen belegen, und die Session, die nach einem Fehlstart mit
 * `launched` im Worktree des Tickets auftaucht. Reine Funktionen; Zeit und
 * Plattform kommen als Parameter. Benutzt von `watch.ts` und dem Wächter.
 */
import type { SessionId } from '../brands'
import { folderKey, type PathPlatform } from '../path-containment'
import type { Session } from '../session'
import { sessionLookup } from '../workflow/board'

/**
 * So lange nach einem Fehlstart mit `launched` gilt eine neue Session im
 * Worktree des Tickets als die, die `claude --bg` startete; bis dahin hält er
 * ihr einen Platz frei. Danach zählt eine Session dort als die des Nutzers (Q8).
 */
export const ADOPT_MS = 5 * 60_000

/** Ein gemerkter Fehlstart, wie die Plätze ihn brauchen (`FailedStart` aus `watch.ts`). */
interface LaunchedFailure {
  ticket: string
  at: number
  worktree?: string | undefined
  launched?: true | undefined
  sessionId?: SessionId | undefined
}

/** Ein Lauf, wie die Plätze ihn brauchen (`AutopilotRun` aus `runs.ts`): offen, solange `end` fehlt. */
interface OpenRun {
  sessionId?: SessionId | undefined
  end?: number | undefined
}

type SlotSession = Pick<Session, 'id' | 'status' | 'automatic'> & Partial<Pick<Session, 'replaces'>>

/**
 * Die Sessions mit Status *läuft*, die einen Platz belegen (Q8, Q43): die mit
 * dem Zeichen „automatisch“ (always-on-agents/06), die eines offenen Laufs
 * (auch wenn das Zeichen sich nicht speichern ließ) und die eines Fehlstarts,
 * dessen Session läuft (`link-failed` oder nach `launched` gefunden,
 * `adoptedFailures`). Sessions, die der Nutzer selbst startet, bremsen den
 * Autopiloten nicht, auch nicht im Worktree eines Tickets.
 */
export function occupyingSessions(
  sessions: readonly SlotSession[],
  { failures, runs }: { failures: readonly LaunchedFailure[]; runs: readonly OpenRun[] }
): Set<SessionId> {
  const find = sessionLookup(sessions)
  const own = [
    ...runs.filter(({ end }) => end === undefined).map(({ sessionId }) => sessionId),
    ...failures.map(({ sessionId }) => sessionId)
  ].flatMap((id) => {
    const found = id === undefined ? undefined : find(id)
    return found ? [found.id] : []
  })
  const automatic = sessions.filter(({ automatic }) => automatic).map(({ id }) => id)
  const ids = new Set([...automatic, ...own])
  return new Set(sessions.filter(({ id, status }) => status === 'running' && ids.has(id)).map(({ id }) => id))
}

/** Ein Fehlstart mit `launched`, dessen Session noch nicht gefunden ist und dessen Frist läuft. */
const searching = (failed: LaunchedFailure, now: number): boolean =>
  !!failed.launched && failed.worktree !== undefined && failed.sessionId === undefined && now < failed.at + ADOPT_MS

/** Die Plätze, die Fehlstarts mit `launched` freihalten, bis ihre Session auftaucht (`ADOPT_MS`). */
export function reservedSlots(failures: readonly LaunchedFailure[], now: number): number {
  return failures.filter((failed) => searching(failed, now)).length
}

/**
 * Die Fehlstarts mit der Session, die `claude --bg` trotzdem startete: Nach
 * `launched` die erste nicht beendete Session ohne Zeichen „automatisch“ im
 * Worktree des Tickets, solange die Frist läuft; Pfade plattformfest
 * verglichen (`folderKey`: Git nennt den Worktree unter Windows mit `/`, der
 * Start mit `\`). Ohne Änderung dieselbe Liste.
 */
export function adoptedFailures<T extends LaunchedFailure>(
  failures: readonly T[],
  sessions: readonly (Pick<Session, 'id' | 'status' | 'automatic'> & Partial<Pick<Session, 'kind' | 'worktree'>>)[],
  { now, platform }: { now: number; platform: PathPlatform }
): readonly T[] {
  const next = failures.map((failed) => {
    if (!searching(failed, now)) return failed
    const key = folderKey(failed.worktree ?? '', platform)
    const found = sessions.find(
      ({ worktree, status, automatic, kind }) =>
        kind !== 'native' &&
        !automatic &&
        status !== 'ended' &&
        worktree !== undefined &&
        folderKey(worktree, platform) === key
    )
    return found ? { ...failed, sessionId: found.id } : failed
  })
  return next.some((failed, at) => failed !== failures[at]) ? next : failures
}

/** Die belegten Plätze: laufende Sessions, laufende Starts, gelungene, deren Session noch nicht läuft, und freigehaltene. */
export interface PendingStart {
  id: SessionId
  ticket: string
}
export function occupiedSlots({
  pendingStarts = [],
  starting,
  settling,
  running,
  reserved = 0
}: {
  pendingStarts?: readonly PendingStart[] | undefined
  starting: ReadonlySet<string>
  settling: readonly { sessionId: SessionId }[]
  running: ReadonlySet<SessionId>
  reserved?: number | undefined
}): number {
  const active = new Set([
    ...running,
    ...pendingStarts.filter(({ ticket }) => !starting.has(ticket)).map(({ id }) => id)
  ])
  return active.size + starting.size + settling.filter(({ sessionId }) => !active.has(sessionId)).length + reserved
}
