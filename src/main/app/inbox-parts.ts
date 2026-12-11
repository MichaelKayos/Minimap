import { createInboxDelivery, createInboxReadModel, createInboxThreadWriter, watchInboxAttention } from '../agent-inbox'
import type { AbsolutePath } from '../../shared/brands'
import { readInboxCheckout } from '../git'
import type { AppFiles } from '../host'
import type { AgentProvider } from '../ports/agent-provider'
import type { AutopilotQuestionRuns } from '../ports/autopilot-questions'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitFiles } from '../ports/git-files'
import type { PlatformId } from '../ports/host-platform'
import type { OpenInboxJournal } from '../ports/inbox-journal'
import type { Logger } from '../ports/logger'
import type { Sessions } from '../sessions'
import type { Terminals } from '../terminal'
import { appAutopilotQuestions } from './inbox-autopilot'
import { inboxTurnContext } from './inbox-turn-context'

type Parts = {
  files: EnvironmentFiles
  gitFiles: GitFiles
  watcher: FileWatcher
  log: Logger
  appFiles: AppFiles
  agentProvider: AgentProvider
  platform: PlatformId
  terminals: Pick<Terminals, 'isAttached' | 'withBackgroundLease'>
}

export function createAppInbox(
  parts: Parts,
  openJournal: OpenInboxJournal,
  sessions: () => Sessions,
  runs?: AutopilotQuestionRuns
) {
  const { files, watcher, log, gitFiles, appFiles, agentProvider, terminals } = parts
  const branchOf = (root: AbsolutePath) => readInboxCheckout(root, gitFiles)
  const inbox = createInboxReadModel({ files, watcher, log, branchOf })
  const inboxWriter = createInboxThreadWriter(files)
  const inboxDelivery = createInboxDelivery({
    openJournal,
    watchInbox: inbox.subscribe,
    provider: agentProvider,
    ...inboxTurnContext(files, appFiles, inboxWriter, branchOf),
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
    providerSessions: agentProvider.sessions
  })
  const watchInbox = (root: AbsolutePath, show: (ids: string[]) => void) =>
    watchInboxAttention(root, inbox, inboxDelivery, show, log, autopilotInbox)
  return { inbox, inboxWriter, inboxDelivery, autopilotInbox, watchInbox }
}
