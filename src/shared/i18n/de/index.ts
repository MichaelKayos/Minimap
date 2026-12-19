/** Der deutsche Katalog. Er ist die Quelle: Sein Typ ist `Messages`. */
import { providerSettings } from './provider-settings'
import { documents } from './documents'
import { autopilot } from './autopilot'
import { dialogs } from './dialogs'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
import { gitDe } from './git'
import { language } from './language'
import { menu } from './menu'
import { nativeChat } from './native-chat'
import { nativeExtensions } from './native-extensions'
import { nativePreviewControl } from './native-preview-control'
import { nativeDesk } from './native-desk'
import { nativeActions } from './native-actions'
import { browser } from './browser'
import { nativeHandoff } from './native-handoff'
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
import { mcpServer } from './mcp-server'
import { corePlugins } from '../../plugins'
import { messagesOf, withPlugins } from '../../plugins/registry'

const coreDe = {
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
  nativeFork,
  nativeExecution,
  nativeInventory,
  nativeAutomation,
  nativeDecision: {
    command: 'Befehl ausführen?',
    file: 'Dateiänderung erlauben?',
    question: 'Rückfrage',
    tool: 'Werkzeug ausführen?',
    approve: 'Einmal erlauben',
    session: 'Für diese Session erlauben',
    granted: { file: 'Bearbeiten erlaubt', tool: (name: string) => `${name} erlaubt` },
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
  ...gitDe,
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
  autopilot
}

/** Der Katalog: der Kern und die Teile der Kern-Erweiterungen (erweiterungen/03); ein Name beider scheitert beim Übersetzen. */
export const de = withPlugins(coreDe, messagesOf(corePlugins, 'de'))

export type Messages = typeof de
