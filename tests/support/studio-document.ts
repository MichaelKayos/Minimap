import type { Language } from '@src/shared/i18n'
import { processLanguage } from '@src/shared/i18n/current'
import { handoffDocument as de } from '@src/shared/i18n/de/studio-handoff-document'
import { handoffDocument as en } from '@src/shared/i18n/en/studio-handoff-document'

/** Die Tests des Dateiformats benötigen keine angemeldete Studio-Oberfläche. */
const documents = { de, en }
export const documentWords = (language: Language = processLanguage()) => documents[language]
