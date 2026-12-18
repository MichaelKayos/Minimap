/**
 * Die Agent Inbox als Kern-Erweiterung (erweiterungen/08, Spike 02): ihre fünf Bereiche des Vertrags mit den alten
 * Kanälen (`inbox.*`, `inbox-access.*` …), ihr Katalog, die Seite `inbox` mit Filter, die Suche in der Seite
 * (`inbox-search`) und ihr Ribbon-Bereich mit Übersicht. Haupt- und Renderer-Teil stehen in
 * `src/main/ipc/plugins/inbox/` und `src/renderer/src/plugins/inbox/`; ihre übrigen Dateien bleiben, wo sie
 * waren.
 */
import { inbox } from '../../contract/inbox'
import { inboxAccess } from '../../contract/inbox-access'
import { inboxArtifacts } from '../../contract/inbox-artifacts'
import { inboxExchange } from '../../contract/inbox-exchange'
import { inboxJobs } from '../../contract/inbox-jobs'
import { inbox as inboxDe } from '../../i18n/de/inbox'
import { inboxAccess as inboxAccessDe } from '../../i18n/de/inbox-access'
import { inboxAlerts as inboxAlertsDe } from '../../i18n/de/inbox-alerts'
import { inboxArtifacts as inboxArtifactsDe } from '../../i18n/de/inbox-artifacts'
import { inboxBackground as inboxBackgroundDe } from '../../i18n/de/inbox-background'
import { inboxDiagnosis as inboxDiagnosisDe } from '../../i18n/de/inbox-diagnosis'
import { inboxExchange as inboxExchangeDe } from '../../i18n/de/inbox-exchange'
import { inboxJobs as inboxJobsDe } from '../../i18n/de/inbox-jobs'
import { inboxProfile as inboxProfileDe } from '../../i18n/de/inboxProfile'
import { inbox as inboxEn } from '../../i18n/en/inbox'
import { inboxAccess as inboxAccessEn } from '../../i18n/en/inbox-access'
import { inboxAlerts as inboxAlertsEn } from '../../i18n/en/inbox-alerts'
import { inboxArtifacts as inboxArtifactsEn } from '../../i18n/en/inbox-artifacts'
import { inboxBackground as inboxBackgroundEn } from '../../i18n/en/inbox-background'
import { inboxDiagnosis as inboxDiagnosisEn } from '../../i18n/en/inbox-diagnosis'
import { inboxExchange as inboxExchangeEn } from '../../i18n/en/inbox-exchange'
import { inboxJobs as inboxJobsEn } from '../../i18n/en/inbox-jobs'
import { inboxProfile as inboxProfileEn } from '../../i18n/en/inboxProfile'
import { definePlugin } from '../define'

export const inboxPlugin = definePlugin({
  id: 'inbox',
  title: (m) => m.inbox.title,
  contract: { inbox, inboxAccess, inboxArtifacts, inboxExchange, inboxJobs },
  messages: {
    de: {
      inbox: inboxDe,
      inboxAlerts: inboxAlertsDe,
      inboxArtifacts: inboxArtifactsDe,
      inboxExchange: inboxExchangeDe,
      inboxDiagnosis: inboxDiagnosisDe,
      inboxBackground: inboxBackgroundDe,
      inboxProfile: inboxProfileDe,
      inboxAccess: inboxAccessDe,
      inboxJobs: inboxJobsDe
    },
    en: {
      inbox: inboxEn,
      inboxAlerts: inboxAlertsEn,
      inboxArtifacts: inboxArtifactsEn,
      inboxExchange: inboxExchangeEn,
      inboxDiagnosis: inboxDiagnosisEn,
      inboxBackground: inboxBackgroundEn,
      inboxProfile: inboxProfileEn,
      inboxAccess: inboxAccessEn,
      inboxJobs: inboxJobsEn
    }
  },
  settings: {},
  menuCommands: {},
  uiCommands: {
    // Strg+F auf der Seite der Inbox: ihr Filter (suche/07, Q13); in der Übersicht vor „Gehe zu“.
    'inbox-search': {
      title: (m) => m.inbox.search,
      keys: 'Mod+F',
      scope: 'inbox',
      overview: { area: 'search', before: 'go-backToGrid', where: (m) => m.inbox.title }
    }
  },
  // Die Inbox gehört erst beim Öffnen zum geladenen Code; Strg+F nimmt dort der Filter der Seite.
  pages: { inbox: { filter: true } },
  // Im Ribbon nach dem Feature Backlog, vor Workflows; ihre Seite ist die Übersicht (app-rahmen/64).
  ribbonAreas: {
    inbox: {
      title: (m) => m.inbox.title,
      icon: 'inbox',
      searchIcon: 'chat',
      overview: true,
      page: 'inbox',
      before: 'workflows'
    }
  }
})
