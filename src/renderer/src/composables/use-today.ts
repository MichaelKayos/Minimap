/** Der heutige Tag des Rechners als `JJJJ-MM-TT`; geht um Mitternacht mit der gemeinsamen Uhr weiter (releases/08). */
import { computed, type ComputedRef } from 'vue'
import { isoDay } from '../../../shared/template-variables/app'
import { useNow } from './use-now'

export function useToday(): ComputedRef<string> {
  const now = useNow()
  return computed(() => isoDay(new Date(now.value)))
}
