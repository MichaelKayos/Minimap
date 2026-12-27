import { computed } from 'vue'
import { harnessDetails as de } from '../../../shared/i18n/de/harness-details'
import { harnessDetails as en } from '../../../shared/i18n/en/harness-details'
import { currentLanguage, m } from './use-i18n'
const catalog = { de, en }
const messages = computed(() => ({ ...m(), harnessDetails: catalog[currentLanguage()] }))
export function useHarnessMessages() {
  return messages
}
