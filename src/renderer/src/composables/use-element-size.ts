import { shallowRef, watch } from 'vue'

/**
 * Die Innenmaße eines Elements, nachgeführt über einen ResizeObserver, solange es da ist; ohne Element
 * oder ohne ResizeObserver (Tests) bleiben sie null.
 */
export function useElementSize(target: () => HTMLElement | undefined) {
  const size = shallowRef({ width: 0, height: 0 })
  watch(
    target,
    (element, _previous, onCleanup) => {
      if (!element || typeof ResizeObserver === 'undefined') return
      const measure = () => {
        size.value = { width: element.offsetWidth, height: element.offsetHeight }
      }
      measure()
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      onCleanup(() => observer.disconnect())
    },
    { immediate: true, flush: 'post' }
  )
  return size
}
