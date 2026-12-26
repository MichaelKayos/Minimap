/**
 * Wo das Handy steht, mit Verlauf: Die Zurück-Geste schließt das Geöffnete, bevor sie die Seite verlässt, und nach dem
 * Neuladen steht dieselbe Ansicht da. Im Verlauf des Browsers liegt nur die Stelle in der Liste, die Liste selbst im
 * `sessionStorage` (`place-store.ts`): So nimmt „Trennen“ beides mit.
 */
import { onScopeDispose, ref, shallowRef } from 'vue'
import { depthOf, home, samePlace, type Route } from '../route'

interface Trail {
  routes: Route[]
  index: number
}

/** Die Stelle, die der Eintrag des Browsers nennt. */
function indexIn(state: unknown): number {
  const place = state && typeof state === 'object' && 'place' in state ? state.place : 0
  return typeof place === 'number' && Number.isInteger(place) && place >= 0 ? place : 0
}

/** `moved` folgt auf die Zurück- oder Vor-Geste, mit dem, was vorher offen war. */
export function useRoute(restored: Route[], moved: (before: Route) => void) {
  const saved = restored[indexIn(history.state)]
  const trail = shallowRef<Trail>(
    saved ? { routes: restored, index: indexIn(history.state) } : { routes: [home()], index: 0 }
  )
  const route = ref<Route>(trail.value.routes[trail.value.index] ?? home())
  if (!saved) history.replaceState({ place: 0 }, '')

  /** Tiefer legt einen Eintrag an, ebenso `over`, was aus etwas anderem heraus aufgeht; ein Wechsel auf gleicher Höhe ersetzt ihn, der Weg zurück geht im Verlauf zurück. */
  function go(next: Route, over = false): void {
    const { routes, index } = trail.value
    const passed = routes.slice(0, index)
    const same = passed.findLastIndex((one) => samePlace(one, next))
    // Ein anderer Reiter liegt gleich über dem Chat, auch wenn im vorigen etwas offen war.
    const besides = !over && depthOf(next) === 1 && depthOf(route.value) > 1
    const before = same < 0 && besides ? passed.findLastIndex((one) => depthOf(one) === 0) + 1 : same
    if (before >= 0 && before < index) {
      trail.value = { routes: routes.with(before, next), index: before }
      history.go(before - index)
    } else {
      const deeper = over || depthOf(next) > depthOf(route.value)
      const at = deeper ? index + 1 : index
      trail.value = { routes: [...routes.slice(0, at), next], index: at }
      if (deeper) history.pushState({ place: at }, '')
      else history.replaceState({ place: at }, '')
    }
    route.value = next
  }
  function onPop({ state }: PopStateEvent): void {
    const { routes, index } = trail.value
    const at = Math.min(indexIn(state), routes.length - 1)
    const next = routes[at]
    // Den eigenen Weg zurück hat `go` schon gezeigt.
    if (!next || at === index) return
    const before = route.value
    trail.value = { routes, index: at }
    route.value = next
    moved(before)
  }
  /** Vergisst den Weg, etwa wenn das Gerät nicht mehr gekoppelt ist. */
  function reset(): void {
    trail.value = { routes: [home()], index: 0 }
    route.value = home()
    history.replaceState({ place: 0 }, '')
  }
  addEventListener('popstate', onPop)
  onScopeDispose(() => removeEventListener('popstate', onPop))
  return { route, trail, go, reset }
}
