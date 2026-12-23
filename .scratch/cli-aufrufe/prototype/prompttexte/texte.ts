/**
 * Die Wörter der Reiterleiste im Rahmen des Clickdummys (cli-aufrufe/24), de und en. Die Leiste baut Ticket 38 in
 * `SettingsTemplates.vue` mit Texten im Katalog; die Wörter des Reiters „Prompt-Texte“ stehen seit Ticket 25 im
 * Katalog unter `workflow.promptTexts`, „Dieser Rechner“ unter `settingsPage.machineScope`.
 */
import { computed } from 'vue'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'

const de = {
  tabs: { templates: 'Vorlagen', prompts: 'Prompt-Texte', variables: 'Variablen' },
  tabsLabel: 'Vorlagen'
}

const en: typeof de = {
  tabs: { templates: 'Templates', prompts: 'Prompt texts', variables: 'Variables' },
  tabsLabel: 'Templates'
}

const WORDS = { de, en }

/** Die Wörter der Leiste in der Sprache der App; folgt einem Wechsel. */
export const usePromptWords = () => computed(() => WORDS[currentLanguage()])
