import { inboxLabels } from '@src/renderer/src/settings/inbox-labels'
/**
 * Die Einstellungen, die das Filterfeld findet (Entscheidung 7), mit denselben Beschriftungen wie ihre Zeilen. Beim Bau
 * melden die Abschnitte ihre Zeilen selbst an; die Liste hier steht für diese Anmeldung.
 */
import type { Messages } from '@src/shared/i18n'
import type { SettingEntry } from './abschnitte'
import type { Words } from './texte'

export function settingEntries(t: Messages, w: Words): SettingEntry[] {
  const p = t.providerSettings
  const reader = t.files.reader
  const history = t.files.history
  const labels = inboxLabels(t)
  const fields: Readonly<Record<string, string>> = labels?.inbox.delivery.settings.fields ?? {}
  const config = t.workflow.config
  const autopilot = t.autopilot.settings
  return [
    { label: w.closeButtons.tray, section: 'general', setting: 'close-button' },
    ...(['theme', 'font', 'width', 'leading', 'metadata'] as const).map((key) => ({
      label: reader[key],
      section: 'documents' as const,
      setting: 'reader-fields'
    })),
    { label: t.codeBlocks.shorten, section: 'documents', setting: 'reader-fields' },
    { label: t.documentLinks.enable, section: 'documents', setting: 'reader-fields' },
    { label: history.enabled, section: 'documents', setting: 'history-enabled' },
    ...(['days', 'perFile', 'mib'] as const).map((key) => ({
      label: history[key],
      section: 'documents' as const,
      setting: `history-${key}`
    })),
    { label: p.remember, section: 'providers', setting: 'remember' },
    { label: p.direct, section: 'providers', setting: 'direct' },
    { label: w.rules, section: 'providers', setting: 'policy' },
    { label: p.managed, section: 'providers', setting: 'managed' },
    ...Object.entries(fields).map(([key, label]) => ({
      label,
      section: 'inbox-limits' as const,
      setting: `limit-${key}`
    })),
    { label: w.background, section: 'inbox-messages', setting: 'background' },
    ...(labels
      ? [{ label: labels.inboxExchange.heading, section: 'general' as const, setting: 'inbox-exchange' }]
      : []),
    { label: config.session, section: 'workflow', setting: 'session' },
    { label: config.target, section: 'workflow', setting: 'session' },
    { label: config.ticketSession, section: 'workflow', setting: 'session' },
    { label: config.worktrees, section: 'workflow', setting: 'worktrees' },
    { label: config.worktreeLocation, section: 'workflow', setting: 'worktrees' },
    { label: autopilot.column, section: 'autopilot', setting: 'autopilot' },
    { label: autopilot.concurrency, section: 'autopilot', setting: 'autopilot' },
    { label: autopilot.model, section: 'autopilot', setting: 'autopilot' },
    { label: autopilot.templates, section: 'autopilot', setting: 'autopilot' },
    { label: t.language.menu, section: 'general', setting: 'language' },
    { label: w.closeButton, section: 'general', setting: 'close-button' },
    { label: t.menu.file.autoSave, section: 'general', setting: 'auto-save' },
    { label: w.ribbon, section: 'general', setting: 'ribbon' },
    { label: t.files.reader.title, section: 'documents', setting: 'reader-fields' },
    { label: t.files.history.title, section: 'documents', setting: 'history' },
    { label: t.settingsPage.images, section: 'documents', setting: 'images' },
    { label: p.defaultProvider, section: 'providers', setting: 'default-provider' },
    { label: p.shortcuts, section: 'providers', setting: 'shortcuts' },
    { label: p.installations, section: 'providers', setting: 'installations' },
    { label: p.cliOverview, section: 'connections', setting: 'cli' },
    { label: w.density, section: 'inbox-messages', setting: 'density' },
    ...(labels
      ? ([
          { label: labels.inbox.delivery.settings.limits, section: 'inbox-limits', setting: 'limits' },
          { label: labels.inboxAccess.trust, section: 'inbox-rights', setting: 'trust' },
          { label: labels.inboxAlerts.enabled, section: 'inbox-messages', setting: 'alerts' }
        ] satisfies SettingEntry[])
      : []),
    { label: config.root, section: 'workflow', setting: 'base' },
    { label: config.columns, section: 'workflow', setting: 'columns' },
    { label: t.workflow.config.mapping, section: 'workflow', setting: 'mapping' },
    { label: w.sections['workflow-templates'], section: 'workflow-templates', setting: 'templates' },
    { label: w.groups.autopilot, section: 'autopilot', setting: 'autopilot' },
    { label: w.groups.extensions, section: 'extensions', setting: 'extensions' }
  ]
}
