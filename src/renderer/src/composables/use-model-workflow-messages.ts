import { computed } from 'vue'
import { modelWorkflow as de } from '../../../shared/i18n/de/model-workflow'
import { modelWorkflow as en } from '../../../shared/i18n/en/model-workflow'
import { currentLanguage } from './use-i18n'

const catalogs = { de, en }
export function useModelWorkflowMessages() {
  return computed(() => catalogs[currentLanguage()])
}
