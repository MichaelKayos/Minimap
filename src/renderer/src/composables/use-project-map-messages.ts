import { computed } from 'vue'
import { projectMap as de } from '../../../shared/i18n/de/project-map'
import { projectMap as en } from '../../../shared/i18n/en/project-map'
import { currentLanguage } from './use-i18n'
export function useProjectMapMessages() {
  return computed(() => ({ de, en })[currentLanguage()])
}
