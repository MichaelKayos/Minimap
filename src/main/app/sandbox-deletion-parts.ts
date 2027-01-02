/**
 * Das Löschen und Behalten von Sandboxen im Zusammenbau (ADR 0048): Woran Minimap eigene Arbeit in einem Ordner erkennt, wie es sie
 * beendet und welche Daten zu ihm gehören. Wer schreibt, ohne dass es hier auffällt, steht in docs/sandbox-loeschen.md.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { movedPath, type FolderMove } from '../../shared/moved-path'
import { containsPath, cwdMatches, pathPlatformFor } from '../../shared/path-containment'
import type { CostParts } from '../costs'
import type { AppFiles } from '../host'
import type { AgentSessions } from '../ports/agent-provider'
import type { AutopilotLocks } from '../ports/autopilot-locks'
import type { FolderData } from '../ports/folder-data'
import type { DialogHost } from '../ports/host-dialog'
import type { Logger } from '../ports/logger'
import type { SessionOutcome } from '../ports/quit-effects'
import type { RecentEnvironments } from '../ports/recents'
import type { WindowRegistry } from '../ports/window-registry'
import type { ProviderRegistry } from '../providers'
import type { StopDependencies } from '../quit'
import {
  createSandboxDeletion,
  createSandboxGuard,
  createSandboxKeeping,
  createSandboxListing,
  createSandboxWorkOf,
  createSandboxWorkers,
  observeStop,
  folderIn,
  type Inside,
  type PlanData,
  type SandboxChangesOf,
  type SandboxPlace,
  type Sandboxes
} from '../sandbox'
import { sessionControl, type NativeSessions } from '../sessions'
import type { Terminals } from '../terminal'
import type { AppParts } from './app-parts'

/** So lange wartet das Zählen auf die Prozesse unter den Shells; was dann nicht feststeht, zählt als laufend. */
const PROGRAMS_LIMIT_MS = 2_000

/** Was in der App läuft. Entsteht nach den Sandboxen; gefragt wird erst beim Nachsehen und Löschen. */
export interface RunningWork {
  terminals: Terminals
  stop: StopDependencies
  nativeSessions: Pick<NativeSessions, 'inFolders'>
  costBook: Pick<CostParts['book'], 'forget'>
  registry: Pick<WindowRegistry, 'environmentPages'>
  agentProvider: { sessions: Pick<AgentSessions, 'listAgents'> }
  providers: Pick<ProviderRegistry, 'agents'>
  previousWriter: ((path: string) => Promise<boolean>) | undefined
  locks: Pick<AutopilotLocks, 'busy'> | undefined
  /** Ob der Nutzer für Claude Code ein eigenes Programm wählte (cli-aufrufe/07). */
  claudeChosen(): boolean
}

/**
 * Jeder Anbieter für sich: Die gemeinsame Liste der App verschweigt, wenn einer ausfällt. Fehlt Claude Code sicher, hat
 * es keine Sessions; jeder andere Fehler seiner Liste bleibt einer. Gemini nennt ohne sein Programm selbst keine.
 */
function listingsOf({ agentProvider, providers, claudeChosen }: RunningWork, claudeMissing: () => Promise<boolean>) {
  const readable = async (sessions: Pick<AgentSessions, 'listAgents'>) => {
    let unreadable = 0
    const listed = await sessions.listAgents({ includeStopped: false, onUnreadable: (count) => (unreadable += count) })
    if (!listed.ok) return { failed: true } as const
    return { failed: false, agents: unreadable === 0 ? listed.value : undefined } as const
  }
  const claude = (sessions: Pick<AgentSessions, 'listAgents'>) => async () => {
    const read = await readable(sessions)
    if (!read.failed) return read.agents
    // Ein gewähltes Programm kann überall liegen: Dass es an den üblichen Orten fehlt, sagt dann nichts.
    return !claudeChosen() && (await claudeMissing()) ? [] : undefined
  }
  const others = providers.agents().flatMap(({ sessions }) => sessions ?? [])
  // Die Liste von Claude nennt alle Konten und scheitert, wenn eines nicht antwortet (mehrere-konten/03).
  return [claude(agentProvider.sessions), ...others.map((sessions) => async () => (await readable(sessions)).agents)]
}

interface Needs {
  platform: Pick<AppParts['platform'], 'id' | 'claudeMissing'>
  files: AppParts['files']
  sandbox: Pick<AppParts['sandbox'], 'folders' | 'data' | 'git'>
}

interface Host {
  appFiles: AppFiles
  log: Logger
  dialog: Pick<DialogHost, 'chooseFolder'>
  recents: Pick<RecentEnvironments, 'remember'>
  running: () => RunningWork
}

/** Was der Nutzer zu Ordnern schrieb und nur Minimap hält: in den Dateien der App und in den Entwürfen nativer Chats. */
export function unsavedTexts(
  { platform, sandbox }: Pick<Needs, 'platform' | 'sandbox'>,
  { appFiles, log, running }: Pick<Host, 'appFiles' | 'log' | 'running'>
): FolderData['unsaved'] {
  const paths = pathPlatformFor(platform.id)
  const data = sandbox.data(appFiles.file, log, paths)
  return async (folders) => {
    const chats = running().nativeSessions.inFolders.draftsIn((path) =>
      folders.some((folder) => containsPath(folder, path, paths))
    )
    if (typeof chats === 'object') return chats
    const stored = await data.unsaved(folders)
    return typeof stored === 'object' ? stored : chats + stored
  }
}

/** Die beiden Wege, auf denen eine Sandbox endet. Sie teilen sich die Prüfung: Nie läuft beides zugleich. */
export function sandboxEndings(
  { platform, files, sandbox }: Needs,
  { appFiles, log, dialog, recents, running }: Host,
  { place, markerOf, changesOf }: { place: SandboxPlace; markerOf: Sandboxes['markerOf']; changesOf: SandboxChangesOf }
) {
  const paths = pathPlatformFor(platform.id)
  const data = sandbox.data(appFiles.file, log, paths)
  const windowIn = (inside: Inside) =>
    running()
      .registry.environmentPages()
      .some(({ environment }) => inside(environment.path))

  async function stopSession(sessionId: SessionId, valid: () => boolean, outcome?: SessionOutcome) {
    if (!valid()) return false
    try {
      const result = await sessionControl.stop('terminal', running().stop, sessionId, undefined, undefined, valid)
      if (!result.ok) outcome?.(sessionId, 'failed')
      else if (result.stopped) outcome?.(sessionId, 'stopped')
      return result.ok
    } catch (error) {
      outcome?.(sessionId, 'failed')
      throw error
    }
  }

  const workers = createSandboxWorkers({
    log,
    platform: paths,
    resolve: sandbox.folders.resolve,
    listings: () => listingsOf(running(), platform.claudeMissing),
    async heldElsewhere(folder) {
      const { previousWriter, locks, terminals } = running()
      if (await previousWriter?.(folder)) return true
      // Die Sperre des Autopilots sagt nicht, wer sie hält. Ist hier selbst ein Fenster offen, hält das Löschen ohnehin.
      const here: Inside = (path) => path === folder
      return !windowIn(here) && !terminals.isStartingAt(here) && !!locks?.busy(folder)
    },
    own: {
      started({ sessionId, attachId, kind }) {
        const { terminals } = running()
        return (
          terminals.isDirectTerminal(sessionId) ||
          (kind === 'background' && attachId !== undefined && terminals.startedHere(attachId))
        )
      },
      open(inside) {
        const { terminals, nativeSessions } = running()
        return (
          windowIn(inside) ||
          terminals.isStartingAt(inside) ||
          terminals.hasShellsIn(inside) ||
          terminals.directTerminalsIn(inside).length > 0 ||
          nativeSessions.inFolders.isOpen(inside)
        )
      },
      async end(inside, valid, outcome) {
        const { terminals, nativeSessions } = running()
        const ended = await Promise.all([
          valid() && observeStop(log, 'shells', () => terminals.closeShellsIn(inside)),
          valid() && observeStop(log, 'native', () => nativeSessions.inFolders.end(inside, valid, outcome)),
          ...terminals
            .directTerminalsIn(inside)
            .map((id) => valid() && observeStop(log, 'direct', () => stopSession(id, valid, outcome)))
        ])
        return ended.every(Boolean)
      },
      async running(inside, listed) {
        const { terminals, nativeSessions } = running()
        const direct = terminals.directTerminalsIn(inside).filter((id) => !listed.has(id))
        const starting = terminals.isStartingAt(inside) ? 1 : 0
        return {
          sessions: direct.length + starting + nativeSessions.inFolders.runningIn(inside),
          terminals: await terminals.programsIn(inside, PROGRAMS_LIMIT_MS)
        }
      },
      closeIdle: (inside) => running().nativeSessions.inFolders.closeIdle(inside),
      stop: stopSession
    }
  })

  const movedFolder = (move: FolderMove) => (folder: string) => {
    const moved = movedPath(folder, move, paths)
    return moved === undefined ? undefined : folderIn(moved)
  }
  const planData: PlanData = async (folders) => {
    const forget = await data.plan(folders)
    const inside: Inside = (path) => folders.some((folder) => containsPath(folder, path, paths))
    return async (to) => {
      // Zuerst, was seine Datei im Speicher hält und sie später wieder schriebe: das Register und das Kostenbuch.
      running().costBook.forget(inside)
      const { inFolders } = running().nativeSessions
      const natives = [
        ...(to ? [await inFolders.moveDrafts(inside, movedFolder({ from: folders, to }))] : []),
        inFolders.forget(inside, { keepDrafts: !!to })
      ]
      for (const native of natives)
        if ('reason' in native) log.error('sandbox.data', new Error(`native Sessions: ${native.reason}`))
      const { failed } = await forget(to)
      return failed.length === 0 && natives.every((native) => 'value' in native)
    }
  }
  const { folders, git } = sandbox
  const guard = createSandboxGuard({ files, folders, place, markerOf, workers })
  const shared = { files, folders, guard, planData, log }
  /** Sie selbst, der Ordner ihrer Worktrees und jeder Worktree, den Git verzeichnet. */
  async function insideOf(path: AbsolutePath): Promise<Inside> {
    const checked = await guard.check(path)
    const reach = 'reason' in checked ? [path] : (await guard.reachOf(checked)).reach
    return (folder) => reach.some((one) => cwdMatches(one, folder, paths))
  }
  return {
    insideOf,
    /** Jede Sandbox des Profils. */
    all: createSandboxListing({ folders, place, guard }),
    /** Was darin läuft, für die Rückfragen. */
    workOf: createSandboxWorkOf({ guard, workers }),
    hasDirectTerminals: (inside: Inside) => running().terminals.directTerminalsIn(inside).length > 0,
    closeIdle: (path: AbsolutePath) => workers.closeIdle([path]),
    /** Löschen, Nachsehen und Reste. */
    deletion: createSandboxDeletion({ ...shared, place, workers, changesOf }),
    keeping: createSandboxKeeping({ ...shared, git, dialog, recents, platform: paths })
  }
}
