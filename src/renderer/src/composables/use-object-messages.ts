import { computed } from 'vue'
import { modelObjects as de } from '../../../shared/i18n/de/model-objects'
import { modelObjects as en } from '../../../shared/i18n/en/model-objects'
import { currentLanguage } from './use-i18n'
export function useObjectMessages() {
  return computed(() => ({ de, en })[currentLanguage()])
}
