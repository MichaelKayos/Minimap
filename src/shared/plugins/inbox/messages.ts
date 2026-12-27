/** Die Texte der Erweiterung `inbox`, getrennt von ihren Daten (performance/10, `../messages.ts`). */
import { inbox as inboxDe } from '../../i18n/de/inbox'
import { inboxAccess as inboxAccessDe } from '../../i18n/de/inbox-access'
import { inboxAlerts as inboxAlertsDe } from '../../i18n/de/inbox-alerts'
import { inboxArtifacts as inboxArtifactsDe } from '../../i18n/de/inbox-artifacts'
import { inboxBackground as inboxBackgroundDe } from '../../i18n/de/inbox-background'
import { inboxDiagnosis as inboxDiagnosisDe } from '../../i18n/de/inbox-diagnosis'
import { inboxExchange as inboxExchangeDe } from '../../i18n/de/inbox-exchange'
import { inboxJobs as inboxJobsDe } from '../../i18n/de/inbox-jobs'
import { inboxProfileLink as inboxProfileDe } from '../../i18n/de/inbox-profile-link'
import { inbox as inboxEn } from '../../i18n/en/inbox'
import { inboxAccess as inboxAccessEn } from '../../i18n/en/inbox-access'
import { inboxAlerts as inboxAlertsEn } from '../../i18n/en/inbox-alerts'
import { inboxArtifacts as inboxArtifactsEn } from '../../i18n/en/inbox-artifacts'
import { inboxBackground as inboxBackgroundEn } from '../../i18n/en/inbox-background'
import { inboxDiagnosis as inboxDiagnosisEn } from '../../i18n/en/inbox-diagnosis'
import { inboxExchange as inboxExchangeEn } from '../../i18n/en/inbox-exchange'
import { inboxJobs as inboxJobsEn } from '../../i18n/en/inbox-jobs'
import { inboxProfileLink as inboxProfileEn } from '../../i18n/en/inbox-profile-link'
import { pluginMessages } from '../define'

export const inboxMessages = pluginMessages({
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
})
