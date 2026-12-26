import { watch } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { useConnection } from './use-connection'

/** Ruft `back`, wenn man zur Seite zurückkehrt oder der Rechner nach einem Abriss wieder antwortet. */
export function useReturn(back: () => void): void {
  const { cut } = useConnection()
  watch(cut, (now) => {
    if (!now) back()
  })
  useDomEvent('document', 'visibilitychange', () => {
    if (!document.hidden) back()
  })
}
