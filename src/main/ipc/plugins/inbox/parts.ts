import {
  createInboxCoordinator,
  createInboxNotices,
  readInboxMemory,
  createInboxClaims,
  createInboxMcp,
  createManagedInbox,
  createInboxDispatch,
  createInboxAccess,
  createInboxDelivery,
  createInboxReadModel,
  createInboxThreadWriter,
  watchInboxAttention
} from '../../../agent-inbox'
import { inboxProviderId } from '../../../../shared/agent-inbox/model'
import type { ProfileProvider } from '../../../../shared/agent-profiles/model'
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import { readSettledCheckout } from '../../../git'
import type { AppFiles } from '../../../host'
import type { AgentProvider } from '../../../ports/agent-provider'
import type { AutopilotQuestionRuns } from '../../../ports/autopilot-questions'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { GitCli } from '../../../ports/git-cli'
import type { InboxHost } from '../../../ports/inbox-host'
import type { Disposable } from '../../../ports/disposable'
import type { GitFiles } from '../../../ports/git-files'
import type { PlatformId } from '../../../ports/host-platform'
import type { OpenInboxJournal } from '../../../ports/inbox-journal'
import type { Logger } from '../../../ports/logger'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'
import { appAutopilotQuestions } from './autopilot'
import type { ProviderRegistry, ProviderPolicy } from '../../../providers'
import { inboxTurnContext } from './turn-context'

import type { AppData } from '../../../ports/app-data'

type Parts = {
  policy: ProviderPolicy
  data: AppData
  focused: () => AbsolutePath | undefined
  notify: ((count: number) => void) | undefined
  files: EnvironmentFiles
  gitFiles: GitFiles
  gitCli: GitCli
  host: InboxHost | undefined
  watcher: FileWatcher
  log: Logger
  appFiles: AppFiles
  agentProvider: AgentProvider
  providers?: ProviderRegistry | undefined
  platform: PlatformId
  terminals: Pick<Terminals, 'isAttached' | 'withBackgroundLease'>
  /** Vor dem Fortsetzen einer gestoppten Session: neues Token für das Studio-Werkzeug (design-studio/24). */
  wake?: ((session: SessionId) => Promise<void>) | undefined
}

function desktopHandlers(
  parts: Parts,
  inboxCoordinator: ReturnType<typeof createInboxCoordinator> | undefined,
  templateOf: ReturnType<typeof inboxTurnContext>['templateOf'],
  readDelivery: ReturnType<typeof createInboxDelivery>['read']
) {
  if (!inboxCoordinator) return { inboxAccess: undefined, dispatch: undefined, managed: undefined }
  const { files, terminals, watcher } = parts
  const inboxAccess = createInboxAccess(parts.data, inboxCoordinator, templateOf)
  const claims = createInboxClaims(inboxCoordinator)
  const dispatch = createInboxDispatch(inboxCoordinator, claims, inboxAccess, files)
  const managed =
    parts.host?.issueTurn &&
    createManagedInbox({
      coordinator: inboxCoordinator,
      claims,
      access: inboxAccess,
      files,
      data: parts.data,
      readDelivery,
      desktop: true,
      issue: parts.host.issueTurn,
      lease: terminals.withBackgroundLease
    })
  inboxCoordinator.onCommand(
    createInboxMcp({
      watcher,
      coordinator: inboxCoordinator,
      access: inboxAccess,
      claims,
      files,
      data: parts.data,
      managed,
      readDelivery,
      desktop: true
    }).handle
  )
  return { inboxAccess, dispatch, managed }
}

export function createAppInbox(
  parts: Parts,
  openJournal: OpenInboxJournal,
  sessions: () => Sessions,
  runs?: AutopilotQuestionRuns
) {
  const { files, watcher, log, gitFiles, appFiles, agentProvider, terminals } = parts
  const branchOf = (root: AbsolutePath) => readSettledCheckout(root, gitFiles)
  const inboxWriter = createInboxThreadWriter(files)
  const inboxCoordinator =
    parts.host &&
    createInboxCoordinator({
      files,
      gitFiles,
      host: parts.host,
      desktop: true,
      writer: inboxWriter,
      listWorktrees: parts.gitCli.listWorktrees,
      trackedInbox: parts.gitCli.trackedInbox
    })
  const inbox = createInboxReadModel({
    data: parts.data,
    files,
    watcher,
    log,
    branchOf,
    ...(inboxCoordinator ? { reconcile: inboxCoordinator.scan } : {})
  })
  const turnContext = inboxTurnContext(files, appFiles, inboxWriter, async (root) => {
    if (inboxCoordinator && (await inboxCoordinator.writable(root)) !== root) return
    return branchOf(root)
  })
  const readDelivery: ReturnType<typeof createInboxDelivery>['read'] = (root) => inboxDelivery.read(root)
  const { inboxAccess, dispatch, managed } = desktopHandlers(
    parts,
    inboxCoordinator,
    turnContext.templateOf,
    readDelivery
  )
  const wrapTurns = (provider: Pick<AgentProvider, 'id' | 'turns' | 'authStatus'>) =>
    provider.turns ? { ...provider, turns: parts.policy.turns(provider.turns, provider.id) } : provider
  const providerFor = parts.providers
    ? (kind: ProfileProvider) => {
        const id = inboxProviderId(kind)
        const found = id ? parts.providers?.agent(id) : undefined
        return found ? wrapTurns(found) : undefined
      }
    : undefined
  const inboxDelivery = createInboxDelivery({
    ...(dispatch ? { dispatch } : {}),
    ...(managed ? { managed } : {}),
    openJournal: inboxCoordinator?.openDelivery ?? openJournal,
    watchInbox: inbox.subscribe,
    provider: wrapTurns(agentProvider),
    ...(providerFor ? { providerFor } : {}),
    ...turnContext,
    sessionBusy: async (id) => terminals.isAttached(id) || Boolean(await sessions().listedAfresh(id)),
    now: Date.now,
    uuid: () => crypto.randomUUID(),
    log
  })
  const autopilotInbox = appAutopilotQuestions({
    ...parts,
    inbox,
    runs,
    sessions,
    providerSessions: agentProvider.sessions,
    automation: parts.policy.automation
  })
  const notices =
    parts.notify &&
    createInboxNotices({
      show: parts.notify,
      focused: parts.focused,
      read: (root) => readInboxMemory(parts.data, root)
    })
  function watchInbox(context: AbsolutePath, show: (ids: string[]) => void): Disposable {
    const start = (root: AbsolutePath) =>
      watchInboxAttention(root, inbox, inboxDelivery, show, log, autopilotInbox, notices?.attach(root, context))
    if (!inboxCoordinator) return start(context)
    let watch: Disposable | undefined
    let disposed = false
    void inboxCoordinator
      .writable(context)
      .then((root) => {
        if (!root || disposed) return
        watch = start(root)
      })
      .catch((error: unknown) => log.error('Inbox-Stamm prüfen', error))
    return {
      dispose() {
        disposed = true
        watch?.dispose()
      }
    }
  }
  return { inbox, inboxWriter, inboxDelivery, autopilotInbox, watchInbox, inboxCoordinator, inboxAccess }
}
