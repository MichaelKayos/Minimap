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
  inboxBundling,
  type BundlePolicy,
  createInboxReadModel,
  createInboxThreadWriter,
  watchInboxAttention
} from '../../../agent-inbox'
import { inboxProviderId, type InboxSnapshot } from '../../../../shared/agent-inbox/model'
import type { ProfileProvider } from '../../../../shared/agent-profiles/model'
import type { AbsolutePath, SessionId } from '../../../../shared/brands'
import type { AppFiles } from '../../../host'
import type { AgentProvider } from '../../../ports/agent-provider'
import type { AutopilotQuestionRun, AutopilotQuestionRuns } from '../../../ports/autopilot-questions'
import type { WorkflowDecisions } from '../../../ports/workflow-decisions'
import type { AutopilotDecisionRuns } from '../../../ports/autopilot-decisions'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Git } from '../../../ports/git'
import type { InboxHost } from '../../../ports/inbox-host'
import type { Disposable } from '../../../ports/disposable'
import type { GitFiles } from '../../../ports/git-files'
import type { PlatformId } from '../../../ports/host-platform'
import type { OpenInboxJournal } from '../../../ports/inbox-journal'
import type { Logger } from '../../../ports/logger'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'
import type { Prompts } from '../../../prompts'
import { appAutopilotDecisions, appAutopilotQuestions } from './autopilot'
import type { ProviderRegistry, ProviderPolicy } from '../../../providers'
import type { UnattendedAccount } from '../../../ports/unattended-account'
import { inboxTurnContext } from './turn-context'

import type { InboxProfile } from '../../../ports/inbox-profile'

type Parts = {
  /** Kürzere Fenster für den Testbuild; sonst gilt `inboxBundling`. */
  bundling?: BundlePolicy | undefined
  policy: ProviderPolicy
  data: InboxProfile
  focused: () => AbsolutePath | undefined
  notify: ((count: number) => void) | undefined
  files: EnvironmentFiles
  gitFiles: GitFiles
  git: Pick<Git, 'inbox' | 'checkout'>
  host: InboxHost | undefined
  watcher: FileWatcher
  log: Logger
  appFiles: AppFiles
  agentProvider: AgentProvider
  providers?: ProviderRegistry | undefined
  unattendedAccount?: UnattendedAccount | undefined
  platform: PlatformId
  terminals: Pick<Terminals, 'isAttached' | 'withBackgroundLease' | 'stopSession' | 'closeTerminal' | 'isTyping'>
  /** Vor dem Fortsetzen einer gestoppten Session: neues Token für das Studio-Werkzeug (design-studio/24). */
  wake?: ((session: SessionId) => Promise<void>) | undefined
  /** Rahmen und Abschnitte der Turns in der Sprache der App, bei jedem Turn gefragt (cli-aufrufe/18). */
  prompts: Pick<Prompts, 'filled'>
  /** Die Entscheidungen der Interaktionsseiten für wartende Autopilot-Läufe (agent-driven-interactions/22). */
  decisions?: (() => WorkflowDecisions | undefined) | undefined
  /** Ist der Lauf des Autopiloten zu einer Rückfrage zu Ende (agent-inbox/13)? */
  ended?: ((root: AbsolutePath, run: AutopilotQuestionRun) => boolean) | undefined
  /** Die Entscheidungsläufe des Autopiloten im Profil (`AutopilotProfile.decisions`). */
  decisionRuns: AutopilotDecisionRuns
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
  runs: AutopilotQuestionRuns
) {
  const { files, watcher, log, gitFiles, appFiles, agentProvider, terminals } = parts
  /** Der volle HEAD, sobald er feststeht: `undefined` solange nicht, `null` außerhalb eines Repositorys. */
  const branchOf = async (root: AbsolutePath) => {
    const head = await parts.git.checkout.settled(root)
    if ('value' in head) return head.value
    return head.reason === 'not-a-repository' ? null : undefined
  }
  const inboxWriter = createInboxThreadWriter(files)
  const inboxCoordinator =
    parts.host &&
    createInboxCoordinator({
      files,
      gitFiles,
      host: parts.host,
      desktop: true,
      writer: inboxWriter,
      listWorktrees: parts.git.inbox.listWorktrees,
      trackedInbox: parts.git.inbox.trackedInbox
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
    ? (kind: ProfileProvider, account?: string) => {
        const id = account ?? inboxProviderId(kind)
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
    accounts: parts.unattendedAccount,
    ...turnContext,
    promptText: (id) => parts.prompts.filled(id),
    bundling: parts.bundling ?? inboxBundling,
    sessionBusy: async (id) => terminals.isAttached(id) || Boolean(await sessions().listedAfresh(id)),
    now: Date.now,
    elapsed: () => performance.now(),
    uuid: () => crypto.randomUUID(),
    log
  })
  const autopilotInbox = appAutopilotQuestions({
    ...parts,
    inbox,
    runs,
    sessions,
    providerSessions: agentProvider.sessions,
    accountStop: parts.policy.accountStop,
    automation: parts.policy.automation
  })
  const autopilotDecisions = appAutopilotDecisions({
    ...parts,
    sessions,
    providerSessions: agentProvider.sessions,
    accountStop: parts.policy.accountStop,
    automation: parts.policy.automation,
    decisionRuns: parts.decisionRuns,
    decisions: () => parts.decisions?.()
  })
  const notices =
    parts.notify &&
    createInboxNotices({
      show: parts.notify,
      focused: parts.focused,
      read: (root) => readInboxMemory(parts.data, root)
    })
  /**
   * Beobachtet die Inbox des Ordners `context`: Aufmerksamkeit, Hinweise und, mit `seen`, jeden Stand ihres Stamms
   * für die Ereignisse der Inbox (architecture/127, `./events.ts`).
   */
  function watchInbox(
    context: AbsolutePath,
    show: (ids: string[]) => void,
    seen?: (root: AbsolutePath, snapshot: InboxSnapshot) => void
  ): Disposable {
    const start = (root: AbsolutePath): Disposable => {
      const attention = watchInboxAttention(
        root,
        inbox,
        inboxDelivery,
        show,
        log,
        autopilotInbox,
        notices?.attach(root, context)
      )
      const states = seen && inbox.subscribe(root, (snapshot) => seen(root, snapshot))
      return {
        dispose() {
          states?.dispose()
          attention.dispose()
        }
      }
    }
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
  return {
    inbox,
    inboxWriter,
    inboxDelivery,
    autopilotInbox,
    autopilotDecisions,
    watchInbox,
    inboxCoordinator,
    inboxAccess
  }
}
