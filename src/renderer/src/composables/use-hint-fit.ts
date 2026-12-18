import { inject, onBeforeUnmount, onMounted, provide, watch, type InjectionKey, type Ref, type WatchSource } from 'vue'

/** Ein ResizeObserver für viele Zeilen: je Element sein Rückruf. */
interface SharedResize {
  /** Meldet das Element an; der Rückgabewert meldet es wieder ab. */
  observe(element: Element, callback: () => void): () => void
}

const SHARED_RESIZE: InjectionKey<SharedResize> = Symbol('shared-resize')

/** Ein eigener Beobachter je Aufruf, wo niemand einen gemeinsamen anbietet. */
function ownResize(element: Element, callback: () => void): () => void {
  const observer = new ResizeObserver(callback)
  observer.observe(element)
  return () => observer.disconnect()
}

/**
 * Die Liste bietet ihren Zeilen einen gemeinsamen ResizeObserver an (Session-Baum), statt
 * dass jede Zeile einen eigenen anlegt. Er entsteht beim ersten Anmelden und endet mit der Liste.
 */
export function provideHintFit(): void {
  let observer: ResizeObserver | undefined
  const callbacks = new Map<Element, () => void>()
  provide(SHARED_RESIZE, {
    observe(element, callback) {
      observer ??= new ResizeObserver((entries) => {
        for (const entry of entries) callbacks.get(entry.target)?.()
      })
      callbacks.set(element, callback)
      observer.observe(element)
      return () => {
        callbacks.delete(element)
        observer?.unobserve(element)
      }
    }
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    callbacks.clear()
  })
}

/**
 * Ein leiser Hinweis hinter einem Titel, der nur steht, wenn er ganz in die Zeile passt
 * (app-rahmen/73, Clickdummy: „Feature › Ticket nur, wenn es in die Zeile passt; sonst
 * entfällt es ganz“). Gemessen wird mit dem Hinweis: Läuft der Titel dann über, bekommt der
 * Hinweis `hidden`. Neu gemessen wird, wenn sich der Text ändert und wenn der Titel seine
 * Breite ändert (über den gemeinsamen Beobachter aus `provideHintFit`, sonst einen eigenen);
 * Zeigen, Messen und Verbergen geschehen in einem Zug, ohne Flackern.
 */
export function useHintFit(
  title: Readonly<Ref<HTMLElement | null | undefined>>,
  hint: Readonly<Ref<HTMLElement | null | undefined>>,
  text: WatchSource
): void {
  const shared = inject(SHARED_RESIZE, undefined)
  function fit(): void {
    const box = title.value
    const shown = hint.value
    if (!box || !shown) return
    shown.hidden = false
    shown.hidden = box.scrollWidth > box.clientWidth
  }

  let stop: (() => void) | undefined
  watch(text, fit, { flush: 'post' })
  onMounted(() => {
    fit()
    if (typeof ResizeObserver === 'undefined' || !title.value) return
    stop = shared ? shared.observe(title.value, fit) : ownResize(title.value, fit)
  })
  onBeforeUnmount(() => stop?.())
}
