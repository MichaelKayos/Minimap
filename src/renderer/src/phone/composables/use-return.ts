import { watch } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { useConnection } from './use-connection'

/** Ruft `back`, wenn man zur Seite zurückkehrt oder der Rechner nach einem Abriss wieder antwortet. */
export function useReturn(back: () => void): void {
  const { online } = useConnection()
  watch(online, (answers) => {
    if (answers) back()
  })
  useDomEvent('document', 'visibilitychange', () => {
    if (!document.hidden) back()
  })
}
