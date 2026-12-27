import { computed } from 'vue'
import { monitorHistory as de } from '../../../shared/i18n/de/monitor-history'
import { monitorHistory as en } from '../../../shared/i18n/en/monitor-history'
import { currentLanguage, m } from './use-i18n'

// Nur der nachgeladene Verlauf braucht die Filtertexte. Für die Messschritte
// gelten dieselben Bezeichnungen wie in der letzten Messung.
const catalogs = { de, en }
const history = computed(() => ({ ...m().systemMonitor.trace, ...catalogs[currentLanguage()] }))
export function useHistoryMessages() {
  return history
}
