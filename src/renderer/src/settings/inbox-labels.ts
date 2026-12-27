import type { Messages } from '../../../shared/i18n'

/** Nur die Teile des Katalogs, die der Filter von der optionalen Inbox liest. */
interface InboxLabels {
  inbox: {
    delivery: { settings: { fields: Readonly<Record<string, string>>; limits: string } }
    view: { overview: string; archiveIdle: string }
  }
  inboxAlerts: { enabled: string; quiet: string }
  inboxExchange: { heading: string }
  inboxAccess: { trust: string; heading: string }
  inboxProfile: { roles: string }
  inboxDiagnosis: { check: string; recovery: string }
}

export function inboxLabels(t: Messages & Partial<InboxLabels>) {
  const { inbox, inboxAlerts, inboxExchange, inboxAccess, inboxProfile, inboxDiagnosis } = t
  if (!inbox || !inboxAlerts || !inboxExchange || !inboxAccess || !inboxProfile || !inboxDiagnosis) return
  return { inbox, inboxAlerts, inboxExchange, inboxAccess, inboxProfile, inboxDiagnosis, settingsPage: t.settingsPage }
}
