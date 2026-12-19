/**
 * Der Filterindex der Seite „Einstellungen“ (app-rahmen/84, Entscheidung 7): jede Einstellung, die das Filterfeld
 * findet, mit derselben Beschriftung wie ihre Zeile, ihrem Abschnitt und ihrer Zeile (`data-setting`). Eine Zeile, die
 * nur unter einer Bedingung erscheint (Direktmodus, Vertrauen der Inbox), bleibt ein Treffer; fehlt sie, springt er zum
 * Titel des Abschnitts. Eine Zeile, die eine Kern-Erweiterung mitbringt, ist nur ein Treffer, solange diese läuft
 * (`plugin`). Eine neue Zeile ergänzt hier ihren Eintrag.
 */
import type { Messages } from '../../../shared/i18n'
import type { SettingEntry } from './settings-filter'
import { groupOf, shownGroups } from './settings-sections'

const each = <K extends string>(keys: readonly K[], entry: (key: K) => SettingEntry): SettingEntry[] => keys.map(entry)

function generalEntries(t: Messages): SettingEntry[] {
  const w = t.settingsPage
  return [
    { label: t.language.menu, section: 'general', setting: 'language' },
    { label: w.closeWindow, section: 'general', setting: 'close-button' },
    { label: w.closeChoices.tray, section: 'general', setting: 'close-button' },
    { label: t.menu.file.autoSave, section: 'general', setting: 'auto-save' },
    { label: w.ribbon, section: 'general', setting: 'ribbon' },
    { label: t.inboxExchange.heading, section: 'general', setting: 'inbox-exchange', plugin: 'inbox' }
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

function providerEntries(t: Messages): SettingEntry[] {
  const p = t.providerSettings
  return [
    { label: p.defaultProvider, section: 'providers', setting: 'default-provider' },
    { label: p.remember, section: 'providers', setting: 'remember' },
    { label: p.direct, section: 'providers', setting: 'direct' },
    { label: p.shortcuts, section: 'providers', setting: 'shortcuts' },
    { label: p.installations, section: 'providers', setting: 'installations' },
    { label: p.managed, section: 'providers', setting: 'managed' },
    { label: t.settingsPage.rules, section: 'providers', setting: 'policy' },
    { label: p.cliOverview, section: 'connections', setting: 'cli' },
    // Ollama (ollama-integration/09, G23)
    { label: p.ollama, section: 'ollama', setting: 'ollama-state' },
    { label: p.ollamaSettings.port, section: 'ollama', setting: 'ollama-port' },
    { label: p.ollamaSettings.model, section: 'ollama', setting: 'ollama-model' },
    { label: p.ollamaSettings.contexts, section: 'ollama', setting: 'ollama-contexts' },
    { label: p.ollamaSettings.servers, section: 'ollama', setting: 'ollama-servers' }
  ]
}

function inboxEntries(t: Messages): SettingEntry[] {
  const fields = t.inbox.delivery.settings.fields
  return [
    { label: t.inboxAlerts.enabled, section: 'inbox-messages', setting: 'alerts' },
    { label: t.settingsPage.density, section: 'inbox-messages', setting: 'density' },
    { label: t.inbox.view.overview, section: 'inbox-messages', setting: 'overview' },
    { label: t.inbox.view.archiveIdle, section: 'inbox-messages', setting: 'archive' },
    { label: t.settingsPage.background, section: 'inbox-messages', setting: 'background' },
    { label: t.settingsPage.backgroundTitle, section: 'inbox-messages', setting: 'background' },
    { label: t.inbox.delivery.settings.limits, section: 'inbox-execution', setting: 'limits' },
    ...each(Object.keys(fields) as (keyof typeof fields)[], (key) => ({
      label: fields[key],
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

function folderEntries(t: Messages): SettingEntry[] {
  const config = t.workflow.config
  const autopilot = t.autopilot.settings
  return [
    // Autopilot (app-rahmen/89): je Zeile ihre Kennung; „Vorlagen“ springt zur ersten Vorlage.
    { label: t.settingsPage.groups.autopilot, section: 'autopilot', setting: 'autopilot-column' },
    { label: autopilot.column, section: 'autopilot', setting: 'autopilot-column' },
    { label: autopilot.concurrency, section: 'autopilot', setting: 'autopilot-concurrency' },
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
export function settingEntries(t: Messages): SettingEntry[] {
  return [
    ...generalEntries(t),
    ...documentEntries(t),
    ...providerEntries(t),
    ...inboxEntries(t),
    ...folderEntries(t),
    ...appEntries(t)
  ]
}

/** Die Einträge, die der Filter gerade findet: ohne Gruppen und Zeilen von Kern-Erweiterungen, die nicht laufen. */
export function shownEntries(t: Messages, running: ReadonlySet<string>): SettingEntry[] {
  const groups = shownGroups(running)
  return settingEntries(t).filter(
    (entry) => groups.includes(groupOf(entry.section)) && (entry.plugin === undefined || running.has(entry.plugin))
  )
}
