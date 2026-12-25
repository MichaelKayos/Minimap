/** Die Texte der Erweiterung `design-studio`, getrennt von ihren Daten (performance/10, `../messages.ts`). */
import { studio as de } from '../../i18n/de/studio'
import { studio as en } from '../../i18n/en/studio'
import { studioDev as devDe } from '../../i18n/de/studio-dev'
import { studioDev as devEn } from '../../i18n/en/studio-dev'
import { pluginMessages } from '../define'

export const designStudioMessages = pluginMessages({
  de: { studio: de, studioDev: devDe },
  en: { studio: en, studioDev: devEn }
})
