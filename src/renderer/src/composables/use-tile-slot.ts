import { onScopeDispose, watch, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'

/** Beobachtet, ob die Kachel im Bild ist; im Fenster ein `IntersectionObserver`. */
type Watcher = (report: (visible: boolean) => void) => { observe(element: Element): void; disconnect(): void }

const intersection: Watcher = (report) =>
  new IntersectionObserver(([entry]) => {
    if (entry) report(entry.isIntersecting)
  })

interface TileSlotServices {
  /** Die Stelle auf der Kachel für das Terminal der Session; `undefined`: keine mehr. */
  slot: (id: SessionId, element: HTMLElement | undefined) => void
  setVisible: (id: SessionId, visible: boolean) => void
  watcher?: Watcher
}

/**
 * Die Stelle einer Kachel für ihr Live-Terminal (infrastructure/24): Sie meldet die Stelle, sobald
 * die Session eine ID hat, bei einer neuen ID die alte als frei und beim Abbau keine mehr.
 * Ohne ID gibt es noch kein Terminal, das hierher ziehen könnte. Dazu meldet sie, ob die
 * Kachel im Bild ist: Sichtbare Kacheln hängen vor den übrigen an (`attach-queue.ts`).
 */
export function useTileSlot(
  id: () => SessionId | '',
  slot: Readonly<Ref<HTMLElement | null>>,
  tile: Readonly<Ref<HTMLElement | null>>,
  services: TileSlotServices
): void {
  watch(
    [slot, id],
    ([element, now], [, before]) => {
      if (before && before !== now) services.slot(before, undefined)
      if (now) services.slot(now, element ?? undefined)
    },
    { flush: 'post' }
  )

  const visibility = (services.watcher ?? intersection)((visible) => {
    const current = id()
    if (current) services.setVisible(current, visible)
  })
  watch(
    tile,
    (element) => {
      visibility.disconnect()
      if (element) visibility.observe(element)
    },
    { flush: 'post' }
  )

  onScopeDispose(() => {
    const current = id()
    if (current) services.slot(current, undefined)
    visibility.disconnect()
    if (current) services.setVisible(current, false)
  })
}
