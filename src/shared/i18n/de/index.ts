/** Der deutsche Katalog. Er ist die Quelle: Sein Typ ist `Messages`. */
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
import { workContextsDe } from './work-context-catalog'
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
import { messagesOf, withPlugins } from '../../plugins/registry'

const coreDe = {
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
    command: 'Befehl ausführen?',
    file: 'Dateiänderung erlauben?',
    question: 'Rückfrage',
    tool: 'Werkzeug ausführen?',
    approve: 'Einmal erlauben',
    session: 'Für diese Session erlauben',
    all: 'Alles erlauben',
    more: 'Weitere Freigaben',
    askAgain: 'Wieder fragen',
    granted: {
      all: 'Alles erlaubt',
      file: 'Bearbeiten erlaubt',
      tool: (name: string) => `${name} erlaubt`,
      command: (command: string) => `„${command}“ erlaubt`,
      commands: (count: number) => `${count} Befehle erlaubt`
    },
    deny: 'Ablehnen',
    reply: 'Antworten',
    waiting: 'Warte auf Bestätigung …',
    failed: 'Antwort nicht bestätigt. Bitte prüfe den Lauf.'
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
  ...workContextsDe,
  sandbox,
  // Der Reiter „Umgebung“ der Begleitfläche (native-agent-sessions/57).
  nativeEnvironment
}

/** Der Katalog: der Kern und die Teile der Kern-Erweiterungen (erweiterungen/03); ein Name beider scheitert beim Übersetzen. */
export const de = withPlugins(coreDe, messagesOf(coreMessages, 'de'))

export type Messages = typeof de
