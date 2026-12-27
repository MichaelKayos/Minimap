import { computed } from 'vue'
import { modelRules as de } from '../../../shared/i18n/de/model-rules'
import { modelRules as en } from '../../../shared/i18n/en/model-rules'
import { currentLanguage } from './use-i18n'

export function useModelRules() {
  return computed(() => ({ de, en })[currentLanguage()])
}
