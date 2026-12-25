import { inboxLabels } from './inbox-labels'
/**
 * Der Filterindex der Seite „Einstellungen“ (app-rahmen/84, Entscheidung 7): jede Einstellung, die das Filterfeld
 * findet, mit derselben Beschriftung wie ihre Zeile, ihrem Abschnitt und ihrer Zeile (`data-setting`). Eine Zeile, die
 * nur unter einer Bedingung erscheint (Direktmodus, Vertrauen der Inbox), bleibt ein Treffer; fehlt sie, springt er zum
 * Titel des Abschnitts. Eine Zeile, die eine Kern-Erweiterung mitbringt, ist nur ein Treffer, solange diese läuft
 * (`plugin`). Eine neue Zeile ergänzt hier ihren Eintrag.
 */
import type { Messages } from '../../../shared/i18n'
import type { CliCallMessages } from '../../../shared/i18n/cli-calls'
import type { SettingEntry } from './settings-filter'
import { groupOf, shownGroups } from './settings-sections'

/** Der Katalog samt den Texten des Teils „Aufruf“, die außerhalb des Katalogs stehen (`useCliCallMessages`). */
type EntryMessages = Messages & { cliCalls: CliCallMessages }

const each = <K extends string>(keys: readonly K[], entry: (key: K) => SettingEntry): SettingEntry[] => keys.map(entry)

function generalEntries(t: Messages, labels: ReturnType<typeof inboxLabels>): SettingEntry[] {
  const w = t.settingsPage
  return [
    { label: t.language.menu, section: 'general', setting: 'language' },
    { label: w.closeWindow, section: 'general', setting: 'close-button' },
    { label: w.closeChoices.tray, section: 'general', setting: 'close-button' },
    { label: t.menu.file.autoSave, section: 'general', setting: 'auto-save' },
    { label: w.ribbon, section: 'general', setting: 'ribbon' },
    // Die Kontexthinweise im nativen Chat (M15, D41).
    { label: w.contextHints, section: 'general', setting: 'context-hints' },
    ...([0, 1, 2] as const).map((index) => ({
      label: w.contextHint[index],
      section: 'general' as const,
      setting: `context-threshold-${index}`
    })),
    ...(labels
      ? [
          {
            label: labels.inboxExchange.heading,
            section: 'general' as const,
            setting: 'inbox-exchange',
            plugin: 'inbox'
          }
        ]
      : [])
  ]
}

/** Ordner: die Felder von ENVIRONMENT.md (ADR 0038). */
function environmentEntries(t: Messages): SettingEntry[] {
  const words = t.environmentFile
  return [
    { label: 'ENVIRONMENT.md', section: 'environment-file', setting: 'environment-file' },
    ...each(['name', 'docs', 'backlog', 'whiteboards', 'setup'] as const, (key) => ({
      label: words.fields[key],
      section: 'environment-file',
      setting: 'environment-file'
    }))
  ]
}

function documentEntries(t: Messages): SettingEntry[] {
  const reader = t.files.reader
  const history = t.files.history
  return [
    { label: reader.title, section: 'documents', setting: 'reader-fields' },
    ...each(['theme', 'font', 'width', 'leading', 'metadata'] as const, (key) => ({
      label: reader[key],
      section: 'documents',
      setting: 'reader-fields'
    })),
    { label: t.codeBlocks.shorten, section: 'documents', setting: 'reader-fields' },
    { label: t.documentLinks.enable, section: 'documents', setting: 'reader-fields' },
    { label: history.title, section: 'documents', setting: 'history' },
    { label: history.enabled, section: 'documents', setting: 'history-enabled' },
    ...each(['days', 'perFile', 'mib'] as const, (key) => ({
      label: history[key],
      section: 'documents',
      setting: `history-${key.toLowerCase()}`
    })),
    { label: t.settingsPage.images, section: 'documents', setting: 'images' }
  ]
}

function providerEntries(t: EntryMessages): SettingEntry[] {
  const p = t.providerSettings
  return [
    { label: p.defaultProvider, section: 'providers', setting: 'default-provider' },
    { label: p.remember, section: 'providers', setting: 'remember' },
    { label: p.claudeSafeMode, section: 'providers', setting: 'claude-safe-mode' },
    { label: p.shortcuts, section: 'providers', setting: 'shortcuts' },
    { label: p.installations, section: 'providers', setting: 'installations' },
    { label: p.managed, section: 'providers', setting: 'managed' },
    { label: t.settingsPage.rules, section: 'providers', setting: 'policy' },
    // Konten (mehrere-konten/06): Das Standardkonto steht erst mit mehr als einem Konto da.
    { label: t.settingsPage.sections.accounts, section: 'accounts', setting: 'accounts' },
    { label: t.accounts.add, section: 'accounts', setting: 'accounts' },
    { label: t.accounts.defaultAccount, section: 'accounts', setting: 'default-account' },
    { label: t.accounts.onlyChosen, section: 'accounts', setting: 'accounts-folder' },
    { label: p.cliOverview, section: 'connections', setting: 'cli' },
    // Aufruf je Anbieter (cli-aufrufe/10)
    { label: t.cliCalls.view.program, section: 'calls', setting: 'call-program' },
    { label: t.cliCalls.view.path, section: 'calls', setting: 'call-path' },
    { label: t.cliCalls.view.call, section: 'calls', setting: 'call-preview' },
    { label: t.cliCalls.view.values, section: 'calls', setting: 'call-values' },
    { label: t.cliCalls.view.extra, section: 'calls', setting: 'call-extra' },
    { label: t.cliCalls.view.variables, section: 'calls', setting: 'call-variables' },
    // Ollama (ollama-integration/09, G23)
    { label: p.ollama, section: 'ollama', setting: 'ollama-state' },
    { label: p.ollamaSettings.port, section: 'ollama', setting: 'ollama-port' },
    { label: p.ollamaSettings.model, section: 'ollama', setting: 'ollama-model' },
    { label: p.ollamaSettings.contexts, section: 'ollama', setting: 'ollama-contexts' },
    { label: p.ollamaSettings.servers, section: 'ollama', setting: 'ollama-servers' }
  ]
}

function inboxEntries(t: ReturnType<typeof inboxLabels>): SettingEntry[] {
  if (!t) return []
  const fields = t.inbox.delivery.settings.fields
  return [
    { label: t.inboxAlerts.enabled, section: 'inbox-messages', setting: 'alerts' },
    { label: t.inboxAlerts.quiet, section: 'inbox-messages', setting: 'quiet' },
    { label: t.settingsPage.density, section: 'inbox-messages', setting: 'density' },
    { label: t.inbox.view.overview, section: 'inbox-messages', setting: 'overview' },
    { label: t.inbox.view.archiveIdle, section: 'inbox-messages', setting: 'archive' },
    { label: t.settingsPage.background, section: 'inbox-messages', setting: 'background' },
    { label: t.settingsPage.backgroundTitle, section: 'inbox-messages', setting: 'background' },
    { label: t.inbox.delivery.settings.limits, section: 'inbox-execution', setting: 'limits' },
    ...Object.entries(fields).map(([key, label]): SettingEntry => ({
      label,
      section: 'inbox-execution',
      setting: `limit-${key.toLowerCase()}`
    })),
    { label: t.inboxAccess.trust, section: 'inbox-communication', setting: 'trust' },
    { label: t.inboxProfile.roles, section: 'inbox-communication', setting: 'roles' },
    { label: t.inboxAccess.heading, section: 'inbox-communication', setting: 'grants' },
    { label: t.inboxDiagnosis.check, section: 'inbox-connections', setting: 'diagnosis' },
    { label: t.inboxDiagnosis.recovery, section: 'inbox-connections', setting: 'diagnosis' }
  ]
}

/** Entscheidungen (agent-driven-interactions/10): die Aktivierung in diesem Ordner. */
function interactionEntries(t: Messages): SettingEntry[] {
  return [
    { label: t.settingsPage.groups.interactions, section: 'interactions', setting: 'interactions' },
    { label: t.settingsPage.interactionsFolder, section: 'interactions', setting: 'interactions' }
  ]
}

function folderEntries(t: Messages): SettingEntry[] {
  const config = t.workflow.config
  const autopilot = t.autopilot.settings
  return [
    // Autopilot (app-rahmen/89): je Zeile ihre Kennung; „Vorlagen“ springt zur ersten Vorlage.
    { label: t.settingsPage.groups.autopilot, section: 'autopilot', setting: 'autopilot-column' },
    { label: autopilot.column, section: 'autopilot', setting: 'autopilot-column' },
    { label: autopilot.concurrency, section: 'autopilot', setting: 'autopilot-concurrency' },
    { label: autopilot.timeLimit, section: 'autopilot', setting: 'autopilot-time-limit' },
    { label: autopilot.features, section: 'autopilot', setting: 'autopilot-features' },
    { label: autopilot.templates, section: 'autopilot', setting: 'autopilot-auto-ticket' },
    { label: autopilot.model, section: 'autopilot', setting: 'autopilot-model' },
    { label: autopilot.effort, section: 'autopilot', setting: 'autopilot-effort' },
    { label: autopilot.permissionMode, section: 'autopilot', setting: 'autopilot-permission-mode' },
    { label: config.root, section: 'workflow', setting: 'base' },
    { label: config.columns, section: 'workflow', setting: 'columns' },
    { label: config.mapping, section: 'workflow', setting: 'mapping' },
    { label: config.session, section: 'workflow', setting: 'session' },
    { label: config.target, section: 'workflow', setting: 'session-target' },
    { label: config.ticketSession, section: 'workflow', setting: 'session-ticket' },
    { label: config.featureSession, section: 'workflow', setting: 'session-feature' },
    { label: config.worktrees, section: 'workflow', setting: 'worktrees' },
    { label: config.worktreeDefault, section: 'workflow', setting: 'worktree-default' },
    { label: config.worktreeLocation, section: 'workflow', setting: 'worktree-location' },
    { label: t.settingsPage.sections['workflow-templates'], section: 'workflow-templates', setting: 'templates' }
  ]
}

function appEntries(t: Messages): SettingEntry[] {
  const endpoint = t.mcpServer.endpoint
  return [
    { label: t.settingsPage.groups.extensions, section: 'extensions', setting: 'extensions' },
    { label: t.settingsPage.groups['mcp-server'], section: 'mcp-server', setting: 'mcp-endpoint' },
    { label: endpoint.withApp, section: 'mcp-server', setting: 'mcp-with-app' },
    { label: endpoint.port, section: 'mcp-server', setting: 'mcp-port' },
    { label: endpoint.token, section: 'mcp-server', setting: 'mcp-token' }
  ]
}

/** Alle Einträge in der Folge der Seite. */
export function settingEntries(t: EntryMessages): SettingEntry[] {
  const labels = inboxLabels(t)
  return [
    ...generalEntries(t, labels),
    ...documentEntries(t),
    ...environmentEntries(t),
    ...providerEntries(t),
    ...inboxEntries(labels),
    ...interactionEntries(t),
    ...folderEntries(t),
    ...appEntries(t)
  ]
}

/** Die Einträge, die der Filter gerade findet: ohne Gruppen und Zeilen von Kern-Erweiterungen, die nicht laufen. */
export function shownEntries(t: EntryMessages, running: ReadonlySet<string>): SettingEntry[] {
  const groups = shownGroups(running)
  return settingEntries(t).filter(
    (entry) => groups.includes(groupOf(entry.section)) && (entry.plugin === undefined || running.has(entry.plugin))
  )
}
