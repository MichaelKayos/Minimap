/**
 * Lädt etwas, das der Strom des Rechners nicht meldet, immer wieder, solange `active` gilt: gleich, nach jeder Pause und
 * beim Zurückkehren zur Seite.
 */
import { onScopeDispose, watch } from 'vue'
import { oneAtATime } from '../one-at-a-time'
import { useReturn } from './use-return'

/** `every`: die Pause bis zum nächsten Mal; ändert sie sich, lädt es gleich. Die Rückgabe lädt sofort. */
export function useRepeat(active: () => boolean, every: () => number, load: () => Promise<void>): () => Promise<void> {
  let next: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  const wanted = (): boolean => !disposed && active()
  const once = oneAtATime(load, wanted)

  async function look(): Promise<void> {
    clearTimeout(next)
    if (!wanted()) return
    await once()
    clearTimeout(next)
    if (wanted()) next = setTimeout(() => void look(), every())
  }
  watch([wanted, every], () => void look(), { immediate: true })
  useReturn(() => void look())
  onScopeDispose(() => {
    disposed = true
    clearTimeout(next)
  })
  return look
}
