import { computed } from 'vue'
import { pullRequestMessages } from '../../../shared/i18n/pull-requests'
import { currentLanguage, m } from './use-i18n'

/** Beim Ausbau der PR-Seite bleiben die PR-Texte für Arbeitsstände im Fenster verfügbar. */
const messages = computed(() => ({ ...m(), ...pullRequestMessages[currentLanguage()] }))

export function usePrMessages() {
  return messages
}
