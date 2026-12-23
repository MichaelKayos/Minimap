import { computed } from 'vue'
import { cliCallMessages } from '../../../shared/i18n/cli-calls'
import { currentLanguage, m } from './use-i18n'

// Nur die nachgeladenen Einstellungen brauchen die Texte des Teils „Aufruf“ und der Vorlagenvariablen; sie stehen nicht
// im Katalog des Einstiegs.
const messages = computed(() => ({ ...m(), ...cliCallMessages[currentLanguage()] }))

export function useCliCallMessages() {
  return messages
}
