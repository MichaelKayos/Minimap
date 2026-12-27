/** Die Texte der Erweiterung `interactions`, getrennt von ihren Daten (performance/10, `../messages.ts`). */
import { interactionAccess as accessDe } from '../../i18n/de/interaction-access'
import { interactionAccess as accessEn } from '../../i18n/en/interaction-access'
import { interactions as de } from '../../i18n/de/interactions'
import { interactions as en } from '../../i18n/en/interactions'
import { interactionExport as exportDe } from '../../i18n/de/interaction-export'
import { interactionExport as exportEn } from '../../i18n/en/interaction-export'
import { interactionReasons as reasonsDe } from '../../i18n/de/interaction-reasons'
import { interactionReasons as reasonsEn } from '../../i18n/en/interaction-reasons'
import { studioExchange as exchangeDe } from '../../i18n/de/studio-exchange'
import { studioExchange as exchangeEn } from '../../i18n/en/studio-exchange'
import { pluginMessages } from '../define'

export const interactionsMessages = pluginMessages({
  de: {
    interactions: de,
    interactionAccess: accessDe,
    studioExchange: exchangeDe,
    interactionExport: exportDe,
    interactionReasons: reasonsDe
  },
  en: {
    interactions: en,
    interactionAccess: accessEn,
    studioExchange: exchangeEn,
    interactionExport: exportEn,
    interactionReasons: reasonsEn
  }
})
