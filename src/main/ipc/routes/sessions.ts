import { sessionDecision } from './session-decision'
import { followSessionList } from './session-list-stream'
import { WindowPart } from '../../page/connection-scope'
import { askGate, type AgentOperationParts } from './agent-operations'
import { operationRequest } from '../../../shared/contract/operation-request'
import { sessionsList, sessionsRead } from '../../../shared/agent-api/operations/read-sessions'
/** Anfragen des Bereichs Sessions. */
import { sessions } from '../../../shared/contract/sessions'
import type { ResumeSessionResult } from '../../../shared/session'
import { timeOperation } from '../../../shared/util/timing'
import { Failed } from '../../../shared/failure'
import { messages } from '../../../shared/i18n/current'
import {
  archiveSession,
  type ArchiveDependencies,
  sessionControl,
  type ResumeDependencies,
  type Sessions,
  historyInEnvironment,
  sessionHandover,
  type NativeSessions
} from '../../sessions'
import { renameSession, type RenameDependencies } from '../../rename'
import { showSessionMenu } from '../../menu'
import type { ConnectionScopes } from '../../page/connection-scope'
import type { Logger } from '../../ports/logger'
import type { MenuHost } from '../../ports/menu-host'
import type { WindowConnection } from '../../ports/connection'
import type { Quit, StopFromWindowDependencies } from '../../quit'
import type { Terminals } from '../../terminal'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { environmentPathIn, reportSessionProgress, windowStillIn } from './window'
import type { SessionId } from '../../../shared/brands'
import type { PromptTextOf } from '../../../shared/prompts/text-of'
import { manualReservation, type ManualCheckout } from './manual-reservation'

export interface SessionsDependencies {
  operations?: AgentOperationParts
  checkout?: ManualCheckout
  nativeSessions?: Pick<NativeSessions, 'find'> | undefined
  /** Die Prompttexte aus dem einen Dienst, für die erste Nachricht aus einer fremden Session. */
  promptText: PromptTextOf
  resume: ResumeDependencies
  stop: StopFromWindowDependencies
  /** Beenden aus einem Fenster, mit dem Zustand aus dem Zusammenbau (architecture/94). */
  quit: Pick<Quit, 'stopFromWindow' | 'stopAnswerReceived'> & Partial<Pick<Quit, 'askStop'>>
  rename: RenameDependencies
  archive: ArchiveDependencies
  /** Die Sessions-Daten aus dem Zusammenbau (`sessions/sessions.ts`). */
  list: Pick<
    Sessions,
    | 'cwdInEnvironment'
    | 'environmentList'
    | 'schedulePush'
    | 'sessionHistory'
    | 'sessionOverviews'
    | 'sessionInEnvironment'
  > &
    Partial<Pick<Sessions, 'isHiddenSession'>>
  registry: Pick<WindowRegistry, 'environmentOf'>
  /** Das Rechtsklick-Menü einer Kachel (Port `MenuHost`). */
  menus: Pick<MenuHost, 'popup'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  terminals: Pick<Terminals, 'terminalOwner'>
  log: Pick<Logger, 'error'>
}

/** Die Oberfläche entscheidet nach der Antwort, ob sie das andere Fenster noch zeigen will. */
async function resumeFrom(
  dependencies: ResumeDependencies,
  {
    list,
    registry,
    scopes,
    terminals,
    checkout,
    quit
  }: Pick<SessionsDependencies, 'list' | 'registry' | 'scopes' | 'terminals' | 'checkout' | 'quit'>,
  sessionId: SessionId,
  asking: WindowConnection
): Promise<ResumeSessionResult> {
  const scope = scopes.scopeOf(asking)
  const path = registry.environmentOf(asking)?.path
  if (list.isHiddenSession && (await list.isHiddenSession(sessionId)))
    return { outcome: 'failed', failure: { kind: 'gone', message: messages().failures.resume.noHistory } }
  const owner = terminals.terminalOwner(sessionId)
  const allowedElsewhere =
    owner !== undefined &&
    owner.id !== asking.id &&
    path !== undefined &&
    (await list.sessionInEnvironment(path, sessionId))
  if (!scope.alive || !windowStillIn(registry, asking, path)) return { outcome: 'elsewhere' }
  const currentOwner = terminals.terminalOwner(sessionId)
  if (currentOwner && !currentOwner.isClosed()) {
    return { outcome: allowedElsewhere && currentOwner.id !== asking.id ? 'elsewhere' : 'resumed' }
  }
  const root = path ?? environmentPathIn(registry)(asking)
  const current = () => scope.alive && windowStillIn(registry, asking, root)
  const guarded: ResumeDependencies = checkout
    ? {
        ...dependencies,
        canLaunch: async () => (!dependencies.canLaunch || (await dependencies.canLaunch())) && current(),
        reserveManual: manualReservation(checkout, root, current, sessionId, sessionId)
      }
    : dependencies
  const decision = sessionDecision(asking, scopes.scopeOf, current, quit.askStop)
  const result = await sessionControl.resume('terminal', guarded, root, sessionId, asking, decision)
  // Die Liste kann vom Stand vor dem Fortsetzen sein.
  list.schedulePush()
  return result
}

/** Die Liste des Fensters durch das Tor; scheitert sie, gilt sie als nicht erreichbar und steht im Protokoll. */
async function gateList(operations: AgentOperationParts, sender: WindowConnection, log: SessionsDependencies['log']) {
  const answer = await askGate(operations, operationRequest(sessionsList))({ details: true, limit: 1 }, sender)
  if ('value' in answer && answer.value.list) return answer.value.list
  log.error('sessions:list', new Error('reason' in answer ? answer.reason : 'unavailable'))
  return { revision: 0, sessions: [], unavailable: true as const }
}

/** Der Verlauf durch das Tor: ohne Verlauf leer, sonst wirft es den Grund für das Fenster. */
async function gateHistory(operations: AgentOperationParts, sender: WindowConnection, session: SessionId) {
  const reply = await askGate(operations, operationRequest(sessionsRead))(
    { session, details: true, limit: 1, length: 1 },
    sender
  )
  if ('value' in reply) return reply.value.history ?? []
  if (reply.reason === 'no-history') return []
  throw new Failed('gone', messages().failures.resume.noHistory)
}

export function routeSessions(router: AppRouter, dependencies: SessionsDependencies): Disposable {
  const streams = new WindowPart<Disposable>()
  const { list, registry, log } = dependencies
  const environmentPathOf = environmentPathIn(registry)
  const historyParts = () => ({
    cwdInEnvironment: list.cwdInEnvironment,
    historyOf: list.sessionHistory,
    native: dependencies.nativeSessions
  })
  return router.area(sessions, {
    list: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      // Ohne Umgebung leer; jeder echte Stand ist neuer.
      if (!environment) return { revision: 0, sessions: [] }
      try {
        const { operations } = dependencies
        if (operations) streams.of(operations.scopeOf(sender), () => followSessionList(operations, sender, false))
        // Beide Wege unter derselben Messung: Die Diagnoseaufzeichnung zeigt damit, wie lange das Fenster wartet.
        return await timeOperation('sessions:list', () =>
          operations ? gateList(operations, sender, log) : list.environmentList(environment.path)
        )
      } catch (error) {
        log.error('sessions:list', error)
        throw error
      }
    },
    // Nur aus der Umgebung dieses Fensters (A17).
    history: (sessionId, sender) =>
      timeOperation('sessions:history', async () => {
        if (dependencies.operations) return gateHistory(dependencies.operations, sender, sessionId)
        const read = await historyInEnvironment(historyParts(), environmentPathOf(sender), sessionId)
        if ('value' in read) return read.value
        if (read.reason === 'denied') throw new Failed('gone', messages().failures.resume.noHistory)
        return []
      }),
    handover: (input, sender) =>
      sessionHandover({ ...historyParts(), promptText: dependencies.promptText }, environmentPathOf(sender), input),
    async overviews(_, sender) {
      // Die Startseite hat keine Umgebung, aus der das Tor einen Aufrufer bilden könnte.
      if (!dependencies.operations || !registry.environmentOf(sender)) return list.sessionOverviews()
      const answer = await askGate(dependencies.operations, operationRequest(sessionsList))(
        { overviews: true, limit: 1 },
        sender
      )
      return 'value' in answer
        ? Object.fromEntries((answer.value.overviews ?? []).map(({ folder, ...summary }) => [folder, summary]))
        : {}
    },
    resume: (sessionId, sender) => resumeFrom(dependencies.resume, dependencies, sessionId, sender),
    answerStop: ({ requestId, confirmed }, sender) =>
      dependencies.quit.stopAnswerReceived(requestId, confirmed, sender),
    stop: ({ sessionId, title, requestId }, sender) =>
      timeOperation('sessions:stop', async () => {
        if (await list.isHiddenSession?.(sessionId)) return { ok: true as const, stopped: false }
        return dependencies.quit.stopFromWindow(dependencies.stop, sessionId, title, sender, (phase) =>
          reportSessionProgress(sender, { kind: 'stop', requestId, sessionId, phase })
        )
      }),
    rename: ({ sessionId, name }, sender) =>
      renameSession(dependencies.rename, environmentPathOf(sender), sessionId, name),
    archive: (sessionId, sender) => archiveSession(dependencies.archive, environmentPathOf(sender), sessionId),
    showMenu: ({ sessionId, entries }, sender) =>
      void showSessionMenu(dependencies.menus, sessionId, entries, sender, dependencies.scopes.scopeOf(sender))
  })
}
