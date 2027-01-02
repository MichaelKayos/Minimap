import { createContributedOperations } from '@src/main/agent-api/contributed-operations'
import { createSessionEvents } from '@src/main/sessions/session-events'
import type { SessionService } from '@src/main/sessions'
import { createStateSource } from '@src/main/page/state-source'
/** Drei Fenster in zwei Projekten mit einem nativen Anbieter, und was die Fernsteuerung davon liest; ohne Routen. */
import { pullView } from '@src/main/agent-api/device-pulls'
import { withViews } from '@src/main/agent-api/device-views'
import { sessionHandlers } from '@src/main/agent-api/sessions/handlers'
import { turnHandlers } from '@src/main/agent-api/sessions/turns'
import { sessionsGet, sessionsList, sessionsRead, sessionsWatch } from '@src/shared/agent-api/operations/read-sessions'
import { sessionCommands } from '@src/main/agent-api/sessions/commands'
import { preflightHandlers } from '@src/main/agent-api/sessions/preflight'
import { sessionsStart } from '@src/shared/agent-api/operations/manage-sessions'
import { providersConnection, providersCapabilities } from '@src/shared/agent-api/operations/native-preflight'
import {
  sessionsSend,
  sessionsTimeline,
  sessionsSteer,
  sessionsInterrupt,
  sessionsAnswer
} from '@src/shared/agent-api/operations/native-turns'
import { deviceViews, deviceOperations } from '@src/main/agent-api/devices/views'
import { arrangePullHandler } from '@src/main/agent-api/devices/arrange-pull-handler'
import { rankBacklogHandler } from '@src/main/agent-api/devices/rank-backlog-handler'
import { routineHandler } from '@src/main/agent-api/devices/routine-handler'
import { assignAgentHandler } from '@src/main/agent-api/devices/assign-agent-handler'
import { answerQuestionHandler } from '@src/main/agent-api/devices/answer-question-handler'
import { markReadHandler } from '@src/main/agent-api/devices/mark-read-handler'
import { reportViewHandler } from '@src/main/agent-api/devices/report-view-handler'
import { createPhoneViews } from '@src/main/agent-api/view/phone-views'
import { projectHandlers } from '@src/main/agent-api/devices/project-handlers'
import { remoteProjectsOperation as remoteProjects } from '@src/shared/agent-api/operations/remote-projects'
import { vi } from 'vitest'
import { jsonChatList } from '@src/main/adapters/app-data/chat-list'
import { jsonPullOrder } from '@src/main/adapters/app-data/pull-order'
import { jsonAnswerSenders } from '@src/main/adapters/app-data/answer-senders'
import { jsonHeldMessages } from '@src/main/adapters/app-data/held-messages'
import { jsonChatWakes } from '@src/main/adapters/app-data/chat-wakes'
import { createAgentApiGate } from '@src/main/agent-api'
import { remoteTerminalHandlers } from '@src/main/agent-api/devices/remote-terminal-handlers'
import { remoteArrangePull } from '@src/shared/agent-api/operations/remote-arrange-pull'
import { remoteRankBacklog } from '@src/shared/agent-api/operations/remote-rank-backlog'
import { remoteRoutines } from '@src/shared/agent-api/operations/remote-routines'
import { remoteAssignAgent } from '@src/shared/agent-api/operations/remote-assign-agent'
import { remoteAnswerQuestion } from '@src/shared/agent-api/operations/remote-answer-question'
import { remoteMarkRead } from '@src/shared/agent-api/operations/remote-mark-read'
import { remoteReportView } from '@src/shared/agent-api/operations/remote-report-view'
import { remoteInput, remoteScreen } from '@src/shared/agent-api/operations/remote-terminal'
import { memoryHistory } from '@tests/fakes/native-history'
import { windowConnectionId, type WindowConnection as Page } from '@src/main/ports/connection'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'
import type { FolderFactsReader } from '@src/main/ports/native-folder-facts'
import type { NativeIndex } from '@src/main/ports/native-index'
import type { InventoryReader } from '@src/main/ports/native-inventory'
import type { DeviceAdmin } from '@src/main/remote-control'
import { createChatReads, type RemoteSources } from '@src/main/device-sessions'
import { testNativeSessions as createNativeSessions } from '@tests/fakes/native-registry'
import { absolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryMentions } from '@tests/fakes/mention-places'
import { memoryLinks } from '@tests/fakes/chat-links'
import { fakeClock } from '@tests/fakes/clock'
import { fakePage } from '@tests/fakes/connection'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { deviceStock } from '@tests/support/device-stock'

export function page(id: number) {
  return { ...fakePage(id), isClosed: () => false, isLoading: () => false, isCrashed: () => false, send: vi.fn() }
}

export interface NativeComputer {
  sessionRegister?: SessionService
  deviceJournal?: import('@src/main/ports/device-journal').DeviceJournal
  mode?: 'wait' | 'complete' | 'question'
  data?: ReturnType<typeof nativeAppData>
  allows?: Parameters<typeof createNativeSessions>[4]
  folders?: ReturnType<typeof fakeNativeFolders>
  files?: Parameters<typeof createNativeSessions>[3]
  provider?: NativeAgentProvider
  inventory?: InventoryReader | undefined
  index?: NativeIndex | undefined
  folderFacts?: FolderFactsReader | undefined
  /** Die gekoppelten Geräte, sonst im Speicher. */
  stock?: ReturnType<typeof deviceStock>
}

/** `/root` ist in den Fenstern `a` und `b` offen, `/other` in `other`. */
export function nativeComputer({
  sessionRegister,
  mode = 'wait',
  data = nativeAppData(),
  allows,
  folders = fakeNativeFolders(),
  files,
  provider = fakeNativeProvider(mode),
  stock = deviceStock(),
  ...reads
}: NativeComputer = {}) {
  const [a, b, other] = [page(1), page(2), page(3)] as const
  const registry = {
    environmentOf: ({ id }: Pick<Page, 'id'>) =>
      id === windowConnectionId(0)
        ? null
        : { name: 'A', path: absolutePath(id === windowConnectionId(3) ? '/other' : '/root') }
  }
  const clock = fakeClock()
  const claude = fakeNativeProvider(mode, 'claude')
  const sessions = createNativeSessions(
    memoryHistory(data),
    provider,
    folders,
    files,
    allows,
    sessionRegister?.ownership,
    provider.id === claude.id ? [] : [claude],
    {
      sessionRegister,
      sessions: sessionRegister && createSessionEvents({ sessionRegister, sink: undefined, environments: () => [] }),
      index: reads.index,
      readInventory: reads.inventory,
      readFolderFacts: reads.folderFacts
    }
  )
  const windows = [a, b, other]
  const favorites = new Set<string>()
  const operations = [
    remoteScreen,
    remoteInput,
    remoteProjects,
    remoteArrangePull,
    remoteRankBacklog,
    remoteReportView,
    remoteMarkRead,
    remoteAnswerQuestion,
    remoteAssignAgent,
    remoteRoutines,
    sessionsList,
    sessionsWatch,
    sessionsGet,
    sessionsRead,
    sessionsTimeline,
    sessionsSend,
    sessionsSteer,
    sessionsInterrupt,
    sessionsAnswer,
    sessionsStart,
    providersConnection,
    providersCapabilities
  ] as const
  const phones = createPhoneViews(() => new Date(clock.now()))
  const handlers = withViews<typeof operations, typeof deviceOperations>(
    {
      ...remoteTerminalHandlers(),
      ...projectHandlers(),
      ...arrangePullHandler(),
      ...rankBacklogHandler(),
      ...reportViewHandler(phones),
      ...markReadHandler(),
      ...answerQuestionHandler(),
      ...routineHandler(),
      ...assignAgentHandler(),
      ...sessionHandlers(),
      ...turnHandlers(),
      ...sessionCommands(),
      ...preflightHandlers()
    },
    deviceOperations,
    deviceViews,
    pullView
  )
  const gate = createAgentApiGate({
    deviceJournal: reads.deviceJournal,
    devices: stock.devices,
    operations,
    contributed: {
      extensionOf: () => 'pull-requests',
      operations: createContributedOperations().operations.filter(({ id }) => id.startsWith('pull-requests.')),
      instructionsFor: () => [],
      onChange: () => ({ dispose() {} }),
      handlerFor: () =>
        sources.pulls()
          ? {
              scope: async ({ caller }) => ({ environment: caller.environment, pageIncluded: true }),
              run: async () => {
                throw Error('Das Handy sieht niemals die vollständige Ansicht des Fensters.')
              }
            }
          : undefined
    },
    handlers,
    access: {
      peek: () => {
        throw new Error('Kein Halter')
      },
      onChange: () => ({ dispose: () => undefined }),
      check: () => {
        throw new Error('Das Gerät fragt das Register der Erweiterungen nie.')
      }
    }
  })
  const deviceGate = vi.fn(gate.forDevice)
  const chatList = jsonChatList(memoryAppData().appData, clock.now)
  const sources: RemoteSources & { admin: () => DeviceAdmin } = {
    screenChanges: createStateSource<[]>,
    devices: stock.devices,
    deviceGate,
    certificate: stock.certificate,
    admin: () => stock.admin,
    clock,
    phoneKey: { read: () => 'schluessel' },
    wakes: jsonChatWakes(memoryAppData().appData),
    watcher: fakeFileWatcher(),
    favorites: {
      has: (session) => favorites.has(session),
      mark: (session, on) => (on ? !!favorites.add(session) : favorites.delete(session))
    },
    reads: createChatReads(chatList.chatReads),
    groups: chatList.chatGroups,
    order: chatList.chatOrder,
    sessionAgents: chatList.sessionAgents,
    pullOrder: jsonPullOrder(memoryAppData().appData),
    heldMessages: jsonHeldMessages(memoryAppData().appData),
    answerSenders: jsonAnswerSenders(memoryAppData().appData),
    profile: 'test',
    pathPlatform: 'posix',
    ownerOf: (root) => windows.find((page) => registry.environmentOf(page)?.path === root),
    openEnvironments: () => [],
    recentEnvironments: () => [],
    openProject: async () => {},
    registry: { environmentPages: () => windows.map((page) => ({ page, environment: registry.environmentOf(page)! })) },
    permitted: () => true,
    promptText: catalogueTexts('de'),
    files: { list: async () => ({ reason: 'missing' }), readText: async () => ({ reason: 'missing' }) },
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    start: {
      account: () => 'claude',
      worktrees: { available: async () => true, create: async () => ({ reason: 'worktree' }), leave: async () => {} }
    },
    pulls: () => undefined,
    pullSessions: () => undefined,
    pullHandover: () => undefined,
    inboxChats: () => undefined,
    agentProfiles: () => undefined,
    agentPages: () => undefined,
    agentQuestions: () => undefined,
    links: memoryLinks(),
    mentions: memoryMentions().places,
    list: {
      onListed: () => ({ dispose: () => {} }),
      keepWatching: () => ({ dispose: () => {} }),
      environmentList: async () => ({ revision: 1, sessions: [] }),
      runningElsewhere: async () => [],
      listedNow: async () => undefined,
      listedAfresh: async () => undefined,
      sessionInEnvironment: async () => true,
      cwdInEnvironment: async (root) => root,
      sessionHistory: async (_id, authorize) =>
        authorize && !(await authorize()) ? { reason: 'denied' } : { value: [] }
    },
    terminals: {
      observeOutput: () => undefined,
      terminalOwner: () => undefined,
      terminalForInput: () => undefined,
      beginPrompt: () => false,
      endPrompt: () => {},
      isChanging: () => false
    }
  }
  return { clock, a, b, other, windows, registry, sessions, sources, provider, claude, data, stock, deviceGate, phones }
}
