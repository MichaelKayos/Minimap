import { revisionMessages } from '../../../shared/i18n/git-revision'
import { computed } from 'vue'
import { gitCenter as de } from '../../../shared/i18n/de/git-center'
import { gitCenter as en } from '../../../shared/i18n/en/git-center'
import { currentLanguage, m } from './use-i18n'
/** Der Einstieg kennt nur den Titel. Die Fachtexte lädt die optionale Git-Seite mit ihren Komponenten. */
const catalog = { de, en }
const messages = computed(() => ({
  ...m(),
  gitActions: { ...m().gitActions, ...revisionMessages[currentLanguage()] },
  gitCenter: catalog[currentLanguage()]
}))
export function useGitCenterMessages() {
  return messages
}
