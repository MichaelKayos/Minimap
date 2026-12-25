/**
 * Laufende Sessions aus Ordnern, die zu keinem offenen Fenster gehören (remote-control/08), je mit ihrem Projekt. Alles
 * kommt aus dem letzten Stand der einen Abfrage (`activity.ts`); hier startet weder `claude` noch `git`. Zu welchem
 * Repository ein Worktree gehört, sagt seine `.git`-Datei: Die Beobachtung der Worktrees läuft nur mit Fenster.
 */
import path from 'node:path'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { locateGit, repositoryRootOf, type GitFacts } from '../../shared/git/git-location'
import { gitFolder } from '../../shared/git/worktrees'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import type { DesktopArchive, LocatedSession, TranscriptIndex } from '../ports/claude-data'
import type { ActivityWatch } from './activity'
import { environmentOfCwd, sessionsOf, type EnvironmentFolders } from './session-list'

/** Eine laufende Session und der Ordner ihres Projekts. */
interface SessionElsewhere {
  project: AbsolutePath
  session: Session
}

interface Folders {
  /** Die Umgebungen der offenen Fenster: Ihre Sessions stehen schon in deren Liste. */
  open: readonly EnvironmentFolders[]
  /** Die Ordner bekannter Projekte. */
  known: readonly AbsolutePath[]
  hiddenSessionIds: ReadonlySet<SessionId>
}

/** Das Arbeitsverzeichnis von Git um einen Ordner: seine Wurzel und die des Haupt-Checkouts. */
interface Checkout {
  folder: AbsolutePath
  main: AbsolutePath
}

/** Das Projekt eines Arbeitsordners: ein bekanntes, sonst das Repository, sonst der Ordner selbst. */
function projectOf(
  cwd: AbsolutePath,
  checkout: Checkout | undefined,
  known: readonly AbsolutePath[],
  platform: PathPlatform
): AbsolutePath {
  const projects = known.map((project) => ({
    path: project,
    roots: checkout && sameFolder(project, checkout.main, platform) ? [checkout.folder] : []
  }))
  return environmentOfCwd(cwd, projects) ?? checkout?.main ?? cwd
}

/** Die laufenden Sessions außerhalb der offenen Umgebungen, jede ID nur einmal. Das Inventar nennt die jüngste zuerst. */
function runningElsewhere(all: LocatedSession[], activity: ActivityWatch, { open, hiddenSessionIds }: Folders) {
  const recorded = new Map<SessionId, LocatedSession[]>()
  for (const info of all) recorded.set(info.sessionId, [...(recorded.get(info.sessionId) ?? []), info])
  const infos: LocatedSession[] = []
  const cwds = new Map<SessionId, AbsolutePath>()
  for (const [sessionId, { cwd }] of activity.listed()) {
    const found = recorded.get(sessionId) ?? []
    // Ein Transkript hat Vorrang vor dem Ordner, den die Abfrage nennt, wie in der Liste einer Umgebung.
    const folders = found.length ? found.map((info) => info.cwd) : cwd ? [cwd] : []
    const [first] = folders
    if (!first || hiddenSessionIds.has(sessionId) || folders.some((folder) => environmentOfCwd(folder, open))) continue
    cwds.set(sessionId, first)
    if (found[0]) infos.push(found[0])
  }
  return { infos, cwds }
}

/** Merkt sich je Arbeitsordner einer laufenden Session, wo sein Repository liegt. */
export function sessionsElsewhere(files: GitFacts, platform: PathPlatform) {
  const checkouts = new Map<AbsolutePath, Promise<Checkout | undefined>>()

  async function locate(cwd: AbsolutePath): Promise<Checkout | undefined> {
    const found = await locateGit(cwd, files, path)
    return found && { folder: gitFolder(found.folder), main: gitFolder(repositoryRootOf(found, path.sep)) }
  }
  function checkoutOf(cwd: AbsolutePath): Promise<Checkout | undefined> {
    const known = checkouts.get(cwd) ?? locate(cwd)
    checkouts.set(cwd, known)
    return known
  }

  return async function read(
    folders: Folders,
    all: LocatedSession[],
    transcripts: TranscriptIndex,
    desktop: DesktopArchive,
    activity: ActivityWatch
  ): Promise<SessionElsewhere[]> {
    const { infos, cwds } = runningElsewhere(all, activity, folders)
    const roots = [...new Set(cwds.values())]
    for (const cwd of checkouts.keys()) if (!roots.includes(cwd)) checkouts.delete(cwd)
    const [first] = roots
    if (!first) return []
    // Ein Durchgang für alle: Die Arbeitsordner selbst grenzen ein.
    const around = { path: first, roots, hiddenSessionIds: folders.hiddenSessionIds }
    const sessions = await sessionsOf(around, infos, transcripts, desktop, activity)
    const placed = sessions.map(async (session) => {
      const cwd = cwds.get(session.id)
      if (!cwd) return undefined
      const checkout = await checkoutOf(cwd)
      const worktree = checkout && checkout.folder !== checkout.main ? checkout.folder : undefined
      return { project: projectOf(cwd, checkout, folders.known, platform), session: { ...session, worktree } }
    })
    return (await Promise.all(placed)).filter((found) => found !== undefined)
  }
}
