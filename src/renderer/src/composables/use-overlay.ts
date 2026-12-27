import { onScopeDispose, watch } from 'vue'
import { useOverlaysStore, type OpenOverlay, type OverlayKind } from '../stores/overlays'

/** Ein angemeldetes Overlay: Es fragt, ob es oben liegt. */
export interface OverlayHandle {
  /** Liegt es oben? Mit `event`: als diese Taste ankam (siehe `topAt`). */
  isTop(event?: Event): boolean
}

/**
 * Meldet ein Overlay im Stapel an (user-interface/03): sofort, oder mit `open`
 * solange es offen ist. Mit dem Besitzer meldet es sich ab. Angemeldet wird
 * schon beim Aufbau, nicht erst beim Einhängen: Ein Dialog in einem Dialog
 * hängt sich vor seinem Rahmen ein, liegt aber über ihm.
 */
export function useOverlay(kind: OverlayKind, open?: () => boolean): OverlayHandle {
  const overlays = useOverlaysStore()
  let current: OpenOverlay | undefined

  function show(now: boolean): void {
    if (now && !current) current = overlays.open(kind)
    else if (!now && current) {
      overlays.close(current)
      current = undefined
    }
  }

  // Synchron: Ein gesetzter Zustand steht sofort im Stapel, nicht erst vor dem nächsten Zeichnen (app-rahmen/52).
  if (open) watch(open, show, { immediate: true, flush: 'sync' })
  else show(true)
  onScopeDispose(() => show(false))

  return {
    isTop: (event) => !!current && (event ? overlays.topAt(event) : overlays.top)?.id === current.id
  }
}
