/** Der englische Katalog. Fehlt ein Eintrag aus `de`, scheitert die Typprüfung. */
import type { Messages } from '../de'
import { providerSettings } from './provider-settings'
import { accounts } from './accounts'
import { documents } from './documents'
import { autopilot } from './autopilot'
import { dialogs } from './dialogs'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
import { language } from './language'
import { menu } from './menu'
import { nativeChat } from './native-chat'
import { nativeExtensions } from './native-extensions'
import { nativePreviewControl } from './native-preview-control'
import { nativeDesk } from './native-desk'
import { nativeEnvironment } from './native-environment'
import { nativeActions } from './native-actions'
import { browser } from './browser'
import { nativeHandoff } from './native-handoff'
import { nativeExcerpts } from './native-excerpts'
import { nativeFork } from './native-fork'
import { nativeExecution } from './native-execution'
import { nativeReasoning } from './native-reasoning'
import { nativeInventory } from './native-inventory'
import { nativeAutomation } from './native-automation'
import { nativePlan } from './native-plan'
import { nativeOptions } from './native-options'
import { nativeChanges } from './native-changes'
import { nativeTeam } from './native-team'
import { nativeMail } from './native-mail'
import { nativeGit } from './native-git'
import { nativeReferences } from './native-references'
import { sessionDialogs } from './sessionDialogs'
import { agentDefaults } from './agentDefaults'
import { sandbox } from './sandbox'
import { setup } from './setup'
import { settingsPage } from './settings-page'
import { extensions } from './extensions'
import { sessionFilters } from './session-filters'
import { outsideImport } from './outside-import'
import { sidebar } from './sidebar'
import { start } from './start'
import { status } from './status'
import { workflow } from './workflow'
import { workflows } from './workflows'
import { workspace } from './workspace'
import { search } from './search'
import { keyOverview } from './key-overview'
import { workContextsEn } from './work-context-catalog'
import { environmentFile } from './environment-file'
import { mcpServer } from './mcp-server'
import { agentAccess } from './agent-access'
import { clientTokens } from './client-tokens'
import { agentCli } from './agent-cli'
import { agentReasons } from './agent-reasons'
import { agentMessages } from './agent-messages'
import { costs } from './costs'
import { tabs } from './tabs'
import { whiteboard } from './whiteboard'
import { costPrices } from './cost-prices'
import { coreMessages } from '../../plugins/messages'
import { messagesOf } from '../../plugins/registry'

export const en: Messages = {
  nativeChanges,
  nativeTeam,
  nativeMail,
  nativeGit,
  nativeReferences,
  providerSettings,
  accounts,
  agentMessages,
  nativePlan,
  nativeOptions,
  nativeChat,
  nativeActions,
  nativeExtensions,
  nativePreviewControl,
  nativeDesk,
  browser,
  nativeHandoff,
  nativeExcerpts,
  nativeFork,
  nativeExecution,
  nativeReasoning,
  nativeInventory,
  nativeAutomation,
  nativeDecision: {
    command: 'Run command?',
    file: 'Allow file change?',
    question: 'Question',
    tool: 'Run tool?',
    approve: 'Allow once',
    session: 'Allow for this session',
    all: 'Allow everything',
    more: 'More approvals',
    askAgain: 'Ask again',
    granted: {
      all: 'Everything allowed',
      file: 'Edits allowed',
      tool: (name: string) => `${name} allowed`,
      command: (command: string) => `“${command}” allowed`,
      commands: (count: number) => `${count} commands allowed`
    },
    deny: 'Decline',
    reply: 'Reply',
    waiting: 'Waiting for confirmation…',
    failed: 'Response unconfirmed. Check the run.'
  },
  language,
  status,
  start,
  menu,
  dialogs,
  ...documents,
  failures,
  environment,
  files,
  sessionDialogs,
  agentDefaults,
  workflow,
  workflows,
  workspace,
  setup,
  outsideImport,
  sidebar,
  settingsPage,
  extensions,
  sessionFilters,
  search,
  keyOverview,
  environmentFile,
  mcpServer,
  agentAccess,
  clientTokens,
  agentCli,
  agentReasons,
  costs,
  tabs,
  whiteboard,
  costPrices,
  autopilot,
  ...workContextsEn,
  sandbox,
  nativeEnvironment,
  // Die Teile der Kern-Erweiterungen (erweiterungen/03); dass sie keinen Namen des Kerns tragen, prüft `de`.
  ...messagesOf(coreMessages, 'en')
}
