import { computed } from 'vue'
import { githubCenter as de } from '../../../shared/i18n/de/github-center'
import { githubCenter as en } from '../../../shared/i18n/en/github-center'
import { currentLanguage } from './use-i18n'
import { usePrMessages } from './use-pr-messages'
const words = { de, en }
export function useGithubMessages() {
  const pr = usePrMessages()
  return computed(() => ({ ...pr.value, githubCenter: words[currentLanguage()] }))
}
