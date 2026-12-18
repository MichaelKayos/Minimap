import { ref, watch, type Ref, type WatchSource } from 'vue'
import { isAtEnd } from '../sessions/reading'

/**
 * Der Verlauf einer nativen Session folgt seinem Ende (infrastructure/24): Wer unten liest, bleibt
 * unten, wenn Antworten kommen (`changes`) oder Verlauf und Eingabe ihre Größe ändern. Wer
 * hochrollt, behält seine Stelle, bis `latest` ihn zurückholt. Solange `paused` gilt (die
 * Suche), springt nichts.
 */
export function useFollowEnd(
  history: Readonly<Ref<HTMLElement | null | undefined>>,
  paused: () => boolean,
  changes: (WatchSource<unknown> | object)[]
) {
  const atEnd = ref(true)

  /** Merkt sich beim Rollen, ob der Leser am Ende steht. */
  function scroll(): void {
    if (history.value) atEnd.value = isAtEnd(history.value)
  }

  /** Springt ans Ende und folgt ihm wieder. */
  function latest(): void {
    if (history.value) history.value.scrollTop = history.value.scrollHeight
    atEnd.value = true
  }

  const follow = (): void => {
    if (atEnd.value && !paused()) latest()
  }

  // Auch beim Wachsen der Eingabe am Gesprächsende bleiben, sofern dort gelesen wird.
  watch(history, (element, _, cleanup) => {
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(follow)
    observer.observe(element)
    cleanup(() => observer.disconnect())
  })
  watch(changes, follow, { flush: 'post' })

  return { atEnd, scroll, latest }
}
