import { computed } from 'vue'
import { azureDevOps as de } from '../../../shared/i18n/de/azure-devops'
import { azureDevOps as en } from '../../../shared/i18n/en/azure-devops'
import { currentLanguage, m } from './use-i18n'

const words = { de, en }
const messages = computed(() => ({ ...m(), azureDevOps: words[currentLanguage()] }))

/** Die Texte der Seite „Azure DevOps“; sie laden mit der Seite, im Einstieg steht nur ihr Titel. */
export function useAzureMessages() {
  return messages
}
