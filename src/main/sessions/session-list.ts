/**
 * Welche Sessions zu einer Umgebung gehören. Titel, Arbeitsordner und Zeiten
 * kommen aus dem Agent SDK, ohne Transkript aus `claude agents --json`. Model,
 * letzte Nachricht und die aktuelle Änderungszeit kommen aus den Transkripten.
 * Führen `/bg` oder `/clear` eine Session unter neuer ID weiter, zählt nur noch diese.
 * Ebenso nach `/clear` in einem Job von `claude --bg`: Es zählt nur seine jüngste ID.
 * Archiviert ist, was das SDK oder die Desktop-App so nennt. Was davon rein
 * ist, steht in `src/shared/sessions/session-list.ts`; hier bleibt das Lesen.
 * Den Stand des SDK hält session-inventory.ts.
 */
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Session, SessionOverview, SessionOverviews } from '../../shared/session'
import { continuationsAmong, continuedInFrom } from '../../shared/sessions/continuations'
import {
  isArchived,
  overviewFrom,
  sessionsInside as listedInside,
  sortByStart,
  subagentsWithStatus,
  summaryAcrossIds
} from '../../shared/sessions/session-list'
import { withStartedFrom, type StartCandidate, type StartedFromPairs } from '../../shared/sessions/started-from'
import { inEnvironment, worktreeRootOf } from '../../shared/git/worktrees'
import { pathPlatform } from '../adapters/platform'
import { cwdMatches } from '../../shared/path-containment'
import type { DesktopArchive, LocatedSession, TranscriptIndex, TranscriptSummary } from '../ports/claude-data'
import type { ActivityWatch } from './activity'

export type { LocatedSession } from '../ports/claude-data'

/** Die Umgebung samt den Ordnern ihrer Worktrees (`worktreeRootsOf` in `sessions.ts`). */
export interface EnvironmentFolders {
  path: AbsolutePath
  /** Die verknüpften Worktrees, wo sie auch liegen; leer ohne Git. */
  roots: readonly string[]
  /** Die entfernten Worktrees (worktree-management/11): Ihre Sessions gehören weiter dazu, als „Worktree entfernt“. */
  removed?: readonly string[]
  /** Sessions der Erweiterungen und native: weder als Inventar noch als Live-Status in der Ansicht. */
  hiddenSessionIds?: ReadonlySet<SessionId>
}

/** Die Umgebung mit den Ordnern ihrer Worktrees, wie die Liste und `session.*` sie zuordnen. */
export const environmentFolders = (
  path: AbsolutePath,
  rootsOf: (path: AbsolutePath) => readonly string[],
  removedOf: (path: AbsolutePath) => readonly string[]
): EnvironmentFolders => ({ path, roots: rootsOf(path), removed: removedOf(path) })

/** Die Ordner, deren Sessions zur Umgebung gehören: die Worktrees und die entfernten. */
const allRoots = ({ roots, removed = [] }: EnvironmentFolders): readonly string[] => [...roots, ...removed]

/** Liegt der Arbeitsordner in einem entfernten Worktree und in keinem, den es gibt? */
export const inRemoved = (cwd: string, { roots, removed = [] }: EnvironmentFolders): true | undefined =>
  worktreeRootOf(cwd, roots, pathPlatform) === undefined && worktreeRootOf(cwd, removed, pathPlatform) !== undefined
    ? true
    : undefined

/** Die Sessions im Ordner der Umgebung und ihren Worktrees, auch die laufenden ohne Transkript. */
function sessionsInside(environment: EnvironmentFolders, all: LocatedSession[], activity: ActivityWatch) {
  const hidden = environment.hiddenSessionIds
  const background = activity.inBackground()
  return listedInside(
    environment.path,
    hidden?.size ? all.filter(({ sessionId }) => !hidden.has(sessionId)) : all,
    hidden?.size ? background.filter(([id]) => !hidden.has(id)) : background,
    pathPlatform,
    allRoots(environment)
  )
}

/** Liegt der Arbeitsordner im Ordner der Umgebung, in einem ihrer Worktrees oder einem entfernten? */
const cwdInside = (environment: EnvironmentFolders, cwd: string): boolean =>
  inEnvironment(environment.path, cwd, allRoots(environment), pathPlatform)

/**
 * Die Umgebung zu einem Arbeitsordner, nach derselben Regel wie die Liste (session-ereignisse/01, `session.*`): von
 * den Umgebungen, in deren Ordner oder Worktree er liegt, die mit dem tiefsten solchen Ordner, gleich in welcher
 * Reihenfolge die Fenster offen sind. Ausgeblendete Sessions zählen hier nicht, es geht nur um den Ordner.
 */
export function environmentOfCwd(cwd: string, environments: readonly EnvironmentFolders[]): AbsolutePath | undefined {
  let best: { path: AbsolutePath; folder: string } | undefined
  for (const environment of environments) {
    const folder = worktreeRootOf(cwd, [environment.path, ...allRoots(environment)], pathPlatform)
    if (folder !== undefined && (!best || cwdMatches(best.folder, folder, pathPlatform)))
      best = { path: environment.path, folder }
  }
  return best?.path
}

/** Steht die Session (mit Transkript oder nur laufend) im Ordner der Umgebung oder einem ihrer Worktrees? */
export function isSessionInside(
  environment: EnvironmentFolders,
  sessionId: SessionId,
  all: LocatedSession[],
  activity: Pick<ActivityWatch, 'inBackground'>
): boolean {
  if (environment.hiddenSessionIds?.has(sessionId)) return false
  const recorded = all.filter((info) => info.sessionId === sessionId)
  // Ein vorhandenes Transkript hat auch dann Vorrang, wenn sein Ordner außerhalb liegt.
  if (recorded.length) return recorded.some(({ cwd }) => cwdInside(environment, cwd))
  const background = activity.inBackground().filter(([id]) => id === sessionId)
  return listedInside(environment.path, [], background, pathPlatform, allRoots(environment)).length > 0
}

/**
 * `/clear` führt einen Job von `claude --bg` unter neuer ID weiter, ohne dass
 * das alte Transkript die neue nennt. Für den Nutzer bleibt es derselbe Job.
 * Darum gilt jede Runde als fortgesetzt in der nächsten, nach ihrem Start.
 */
function clearedRounds(
  jobRounds: Map<string, SessionId[]>,
  all: LocatedSession[],
  transcripts: TranscriptIndex
): Map<SessionId, SessionId> {
  const byId = new Map(all.map((info) => [info.sessionId, info]))
  const startOf = (sessionId: SessionId): number => {
    const info = byId.get(sessionId)
    return info?.createdAt ?? info?.lastModified ?? transcripts.modifiedAt(sessionId) ?? 0
  }
  const links = new Map<SessionId, SessionId>()
  for (const rounds of jobRounds.values()) {
    rounds.sort((a, b) => startOf(a) - startOf(b) || a.localeCompare(b))
    rounds.slice(0, -1).forEach((sessionId, index) => links.set(sessionId, rounds[index + 1]!))
  }
  return links
}

interface CurrentSessions {
  sessions: LocatedSession[]
  predecessors: Map<SessionId, SessionId[]>
}

/** Die Sessions der Umgebung ohne die IDs, unter denen sie früher liefen. */
async function currentSessions(
  environment: EnvironmentFolders,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  activity: ActivityWatch
): Promise<CurrentSessions> {
  const inside = sessionsInside(environment, all, activity)
  const shown = inside.map((info) => info.sessionId)
  const visible = (id: SessionId): boolean => !environment.hiddenSessionIds?.has(id)
  const neighbours = transcripts.neighboursOf(shown).filter(visible)
  /** Nach der kurzen ID eines Jobs die Sessions, unter denen er lief. */
  const jobRounds = new Map<string, SessionId[]>()
  const links = await Promise.all(
    [...new Set([...shown, ...neighbours])].map(async (sessionId) => {
      const [{ continuedIn, background }, clearedFrom] = await Promise.all([
        transcripts.summaryOf(sessionId),
        transcripts.clearedFrom(sessionId)
      ])
      if (background) {
        // Die erste Runde nennt keinen Job. Ihre ID beginnt mit seiner kurzen ID.
        const job = (await transcripts.jobOf(sessionId)) ?? sessionId.slice(0, 8).toLowerCase()
        jobRounds.set(job, [...(jobRounds.get(job) ?? []), sessionId])
      }
      // Im Hintergrund vermerkt das Transkript `/clear` nicht. Dann gilt, was die Abfragen sahen.
      const cleared = clearedFrom ?? activity.clearedFrom(sessionId)
      return {
        sessionId,
        continuedIn: continuedIn && visible(continuedIn) ? continuedIn : undefined,
        clearedFrom: cleared && visible(cleared) ? cleared : undefined
      }
    })
  )
  const continuedIn = continuedInFrom(links)
  // Was die Abfragen nicht miterlebt haben, etwa vor dem Start der App, verbindet der Job.
  for (const [sessionId, next] of clearedRounds(jobRounds, all, transcripts)) {
    if (!continuedIn.has(sessionId)) continuedIn.set(sessionId, next)
  }
  const { replaced, predecessors } = continuationsAmong(
    shown,
    neighbours,
    continuedIn,
    (sessionId) => activity.activityOf(sessionId).location
  )
  return { sessions: inside.filter((info) => !replaced.has(info.sessionId)), predecessors }
}

/** Archivierte Sessions zählen nicht, auch nicht für die Farbe. */
export async function overviewOf(
  environment: EnvironmentFolders,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  desktop: DesktopArchive,
  activity: ActivityWatch
): Promise<SessionOverview> {
  const { sessions } = await currentSessions(environment, all, transcripts, activity)
  const inside = sessions.filter((info) => !isArchived(info, desktop))
  return overviewFrom(inside.map((info) => activity.activityOf(info.sessionId).status))
}

/** Die Übersicht je Umgebung, nach ihrem Pfad. */
export async function overviewsOf(
  environments: readonly { path: AbsolutePath }[],
  foldersOf: (path: AbsolutePath) => Promise<EnvironmentFolders>,
  ...stand: [LocatedSession[], TranscriptIndex, DesktopArchive, ActivityWatch]
): Promise<SessionOverviews> {
  const read = environments.map(async ({ path }) => [path, await overviewOf(await foldersOf(path), ...stand)] as const)
  return Object.fromEntries(await Promise.all(read))
}

/** Was eine Kachel aus den Transkripten unter allen IDs der Session zeigt (`summaryAcrossIds`). */
async function summaryOfIds(
  ids: SessionId[],
  transcripts: TranscriptIndex
): Promise<Omit<TranscriptSummary, 'continuedIn'>> {
  const [own, ...earlier] = await Promise.all(ids.map((id) => transcripts.summaryOf(id)))
  return summaryAcrossIds(own!, earlier)
}

/** Wie `sessionsOf` Starts mit `claude --bg` erfährt. */
export interface StartedFromSource {
  /** Die bisher gefundenen Paare, sofort. */
  pairs(): StartedFromPairs
  /** Stößt im Hintergrund die Suche in den Transkripten an. */
  scan(candidates: StartCandidate[], transcripts: TranscriptIndex): void
}

/** Nach Startzeit, älteste zuerst. Das Raster sortiert danach noch nach Status. */
export async function sessionsOf(
  environment: EnvironmentFolders,
  all: LocatedSession[],
  transcripts: TranscriptIndex,
  desktop: DesktopArchive,
  activity: ActivityWatch,
  startedFrom?: StartedFromSource
): Promise<Session[]> {
  const current = await currentSessions(environment, all, transcripts, activity)
  const idsOf = (sessionId: SessionId): SessionId[] => [sessionId, ...(current.predecessors.get(sessionId) ?? [])]
  const byId = new Map(all.map((info) => [info.sessionId, info]))
  const sorted = sortByStart(
    current.sessions,
    idsOf,
    (id) => byId.get(id)?.createdAt,
    (id) => activity.firstStartOf(id)
  )
  const sessions = await Promise.all(
    sorted.map(async (info) => {
      const ids = idsOf(info.sessionId)
      const summary = await summaryOfIds(ids, transcripts)
      const found = await transcripts.subagentsOf(ids)
      // Erst nach dem Warten: So ist es der neueste Stand.
      const live = activity.activityOf(info.sessionId)
      return {
        id: info.sessionId,
        providerId: info.providerId ?? DEFAULT_PROVIDER_ID,
        cwd: info.cwd,
        worktree: worktreeRootOf(info.cwd, environment.roots, pathPlatform),
        worktreeRemoved: inRemoved(info.cwd, environment),
        lastActivity: Math.max(info.lastModified, transcripts.modifiedAt(info.sessionId) ?? 0),
        title: info.summary || undefined,
        archived: isArchived(info, desktop),
        replaces: current.predecessors.get(info.sessionId),
        ...summary,
        subagents: found && subagentsWithStatus(found, live.location),
        ...live
      }
    })
  )
  if (!startedFrom) return sessions
  // Die Suche läuft im Hintergrund: Die erste Liste wartet nicht auf große Transkripte.
  startedFrom.scan(
    sorted.map((info) => ({
      id: info.sessionId,
      ids: idsOf(info.sessionId).map((id) => ({ id, createdAt: byId.get(id)?.createdAt }))
    })),
    transcripts
  )
  return withStartedFrom(sessions, startedFrom.pairs())
}
