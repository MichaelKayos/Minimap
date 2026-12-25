import { computed, type ComputedRef } from 'vue'
import { currentLanguage } from '../../composables/use-i18n'
import { remoteText } from '../../../../shared/i18n/remote'

/** Die Texte der Fernsteuerung, neben dem Katalog der App (`useMessages`). */
export function useRemoteText(): ComputedRef<ReturnType<typeof remoteText>> {
  return computed(() => remoteText(currentLanguage()))
}
