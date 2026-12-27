import { onScopeDispose, watch, type Ref } from 'vue'

/**
 * Ruft `seen` einmal, sobald das Element ins Bild kommt, etwa damit eine Kachel ihre Vorschau
 * erst dann liest (whiteboards/03). Ohne `IntersectionObserver` (Tests ohne Fenster) sofort.
 */
export function useFirstSight(element: Readonly<Ref<HTMLElement | null>>, seen: () => void): void {
  if (typeof IntersectionObserver === 'undefined') {
    seen()
    return
  }
  let done = false
  const observer = new IntersectionObserver((entries) => {
    if (done || !entries.some((entry) => entry.isIntersecting)) return
    done = true
    observer.disconnect()
    seen()
  })
  watch(
    element,
    (now, before) => {
      if (before) observer.unobserve(before)
      if (now && !done) observer.observe(now)
    },
    { immediate: true, flush: 'post' }
  )
  onScopeDispose(() => observer.disconnect())
}
