/** Der deutsche Katalog. Er ist die Quelle: Sein Typ ist `Messages`. */
import { dashboard } from './dashboard'
import { providerSettings } from './provider-settings'
import { documents } from './documents'
import { autopilot } from './autopilot'
import { dialogs } from './dialogs'
import { inboxExchange } from './inbox-exchange'
import { inboxArtifacts } from './inbox-artifacts'
import { inboxAlerts } from './inbox-alerts'
import { inboxBackground } from './inbox-background'
import { inboxDiagnosis } from './inbox-diagnosis'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
import { gitDe } from './git'
import { inbox } from './inbox'
import { inboxProfile } from './inboxProfile'
import { inboxJobs } from './inbox-jobs'
import { inboxAccess } from './inbox-access'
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
import { sessionFilters } from './session-filters'
import { sidebar } from './sidebar'
import { start } from './start'
import { composer } from './composer'
import { studio } from './studio'
import { status } from './status'
import { workflow } from './workflow'
import { workflows } from './workflows'
import { workspace } from './workspace'
import { search } from './search'
import { keyOverview } from './key-overview'
import { systemMonitor } from './system-monitor'

const inboxMessages = {
  inbox,
  inboxAlerts,
  inboxArtifacts,
  inboxExchange,
  inboxDiagnosis,
  inboxBackground,
  inboxProfile,
  inboxAccess,
  inboxJobs
}

export const de = {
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
    approve: 'Einmal erlauben',
    deny: 'Ablehnen',
    reply: 'Antworten',
    waiting: 'Warte auf Bestätigung …',
    failed: 'Antwort nicht bestätigt. Bitte prüfe den Lauf.'
  },
  language,
  status,
  start,
  composer,
  dashboard,
  menu,
  dialogs,
  ...inboxMessages,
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
  sessionFilters,
  studio,
  search,
  keyOverview,
  autopilot,
  systemMonitor
}

export type Messages = typeof de
