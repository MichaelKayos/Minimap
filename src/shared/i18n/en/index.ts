/** Der englische Katalog. Fehlt ein Eintrag aus `de`, scheitert die Typprüfung. */
import type { Messages } from '../de'
import { providerSettings } from './provider-settings'
import { documents } from './documents'
import { autopilot } from './autopilot'
import { dialogs } from './dialogs'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
import { gitEn } from './git'
import { language } from './language'
import { menu } from './menu'
import { nativeChat } from './native-chat'
import { nativeExtensions } from './native-extensions'
import { nativePreviewControl } from './native-preview-control'
import { nativeDesk } from './native-desk'
import { nativeActions } from './native-actions'
import { browser } from './browser'
import { nativeHandoff } from './native-handoff'
import { nativeExcerpts } from './native-excerpts'
import { nativeFork } from './native-fork'
import { nativeExecution } from './native-execution'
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
import { setup } from './setup'
import { settingsPage } from './settings-page'
import { extensions } from './extensions'
import { sessionFilters } from './session-filters'
import { sidebar } from './sidebar'
import { start } from './start'
import { studio } from './studio'
import { status } from './status'
import { workflow } from './workflow'
import { workflows } from './workflows'
import { workspace } from './workspace'
import { search } from './search'
import { keyOverview } from './key-overview'
import { workContextsEn } from './work-context-catalog'
import { mcpServer } from './mcp-server'
import { corePlugins } from '../../plugins'
import { messagesOf } from '../../plugins/registry'

export const en: Messages = {
  nativeChanges,
  nativeTeam,
  nativeMail,
  nativeGit,
  nativeReferences,
  providerSettings,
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
  nativeInventory,
  nativeAutomation,
  nativeDecision: {
    command: 'Run command?',
    file: 'Allow file change?',
    question: 'Question',
    approve: 'Allow once',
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
  ...gitEn,
  sessionDialogs,
  workflow,
  workflows,
  workspace,
  setup,
  sidebar,
  settingsPage,
  extensions,
  sessionFilters,
  studio,
  search,
  keyOverview,
  mcpServer,
  autopilot,
  ...workContextsEn,
  // Die Teile der Kern-Erweiterungen (erweiterungen/03); dass sie keinen Namen des Kerns tragen, prüft `de`.
  ...messagesOf(corePlugins, 'en')
}
