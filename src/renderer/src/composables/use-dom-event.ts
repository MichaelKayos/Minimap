import { effectScope, getCurrentInstance, onMounted, onScopeDispose, watch } from 'vue'

/** Tasten am Fenster gehen über `useWindowKey`: Es fragt den Stapel der Overlays. */
type KeyEvent = 'keydown' | 'keyup' | 'keypress'

/**
 * Meldet an, sofort oder in einer Komponente beim Einhängen (Reihenfolge des Dokuments), auch für `useWindowKey`.
 * Ist die Komponente schon eingehängt (Aufruf aus ihrem `onMounted`, etwa über `useFollowers`), käme ein neues
 * `onMounted` nie mehr: dann sofort.
 */
export function whenMounted(add: () => void): void {
  const instance = getCurrentInstance()
  if (instance && !instance.isMounted) onMounted(add)
  else add()
}

/**
 * Ein Zuhörer an `window` oder `document` (architecture/100), der einzige Weg dorthin neben
 * `useWindowKey` (Lint). Abgemeldet wird mit dem Besitzer: dem Scope der Komponente oder
 * des Stores, in dem der Aufruf steht. Das Ziel als Name: Beim Rendern ohne DOM gibt es keins.
 */
export function useDomEvent<K extends Exclude<keyof WindowEventMap, KeyEvent>>(
  target: 'window',
  type: K,
  listener: (event: WindowEventMap[K]) => void,
  options?: AddEventListenerOptions
): void
export function useDomEvent<K extends Exclude<keyof DocumentEventMap, KeyEvent>>(
  target: 'document',
  type: K,
  listener: (event: DocumentEventMap[K]) => void,
  options?: AddEventListenerOptions
): void
export function useDomEvent(
  target: 'window' | 'document',
  type: string,
  listener: (event: Event) => void,
  options: AddEventListenerOptions = {}
): void {
  let added: EventTarget | undefined
  whenMounted(() => {
    added = target === 'window' ? window : document
    added.addEventListener(type, listener, options)
  })
  onScopeDispose(() => added?.removeEventListener(type, listener, options))
}

/**
 * Ruft `tick` alle `ms` Millisekunden (architecture/100), mit `when` nur, solange es gilt.
 * Endet mit dem Besitzer wie `useDomEvent`.
 */
export function useInterval(tick: () => void, ms: number, when: () => boolean = () => true): void {
  let timer: ReturnType<typeof setInterval> | undefined
  const stop = (): void => {
    clearInterval(timer)
    timer = undefined
  }
  watch(
    when,
    (on) => {
      if (!on) stop()
      else timer ??= setInterval(tick, ms)
    },
    { immediate: true }
  )
  onScopeDispose(stop)
}

/** `useInterval` mit eigenem Ende statt dem des Besitzers: für einen Takt, den sein Aufrufer beendet (`poll` der API v1). */
export function ownInterval(tick: () => void, ms: number): () => void {
  const scope = effectScope(true)
  scope.run(() => useInterval(tick, ms))
  return () => scope.stop()
}
