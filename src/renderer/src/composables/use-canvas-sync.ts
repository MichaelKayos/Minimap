import type { ShallowRef } from 'vue'
import type { CanvasFilePreview } from '../../../shared/contract/canvas'
import type { PaneId } from '../../../shared/pane'
import { api } from '../app/api'
import { canvasSlots } from '../frame/pane-slots'
import { isOwnUpdate } from '../preview/file-view'
import { useLeaveGuardsStore } from '../stores/leave-guards'
import type { createCanvasDocument } from './use-canvas-document'
import type { useCanvasLeave } from './use-canvas-leave'
import { useDomEvent } from './use-dom-event'

interface CanvasSync {
  pane: PaneId
  path: string
  canvas: Pick<ReturnType<typeof createCanvasDocument>, 'receive'>
  files: ShallowRef<Record<string, CanvasFilePreview>>
  /** Meldet dem Hauptprozess die Dateien im Ausschnitt; `true` sofort. */
  sendWatched: (now: boolean) => void
  leave: ReturnType<typeof useCanvasLeave>
}

/** Hauptprozess und Wächter fürs Verlassen; ohne Angabe die App-API und der Store `leave-guards`. */
interface CanvasSyncServices {
  canvas: Pick<typeof api.canvas, 'onUpdate' | 'onFiles' | 'show'>
  guards: Pick<ReturnType<typeof useLeaveGuardsStore>, 'registerLeaveGuard' | 'unregisterLeaveGuard'>
}

/**
 * Die Verbindung einer Canvas zum Hauptprozess und zum Feld (infrastructure/24): `start` meldet den
 * Wächter für das Verlassen an, folgt Stand und Dateien dieser Canvas in diesem Feld, nimmt den
 * Slot und lässt die Datei beobachten. Vor dem Entladen des Fensters sichert sie, was geht.
 * `stop` meldet alles ab und schließt die Canvas; die Beobachtung endet nur, wenn diese Ansicht
 * den Slot noch hält, nicht die einer neuen Ansicht desselben Feldes (`pane-slots.ts`).
 */
export function useCanvasSync(
  { pane, path, canvas, files, sendWatched, leave }: CanvasSync,
  services: CanvasSyncServices = { canvas: api.canvas, guards: useLeaveGuardsStore() }
) {
  const { guards } = services
  const unsubscribe: (() => void)[] = []
  useDomEvent('window', 'beforeunload', leave.onUnload)

  function start(): void {
    guards.registerLeaveGuard(pane, leave.confirmLeave, leave.hasUnsaved, leave.prepareLeave)
    unsubscribe.push(
      services.canvas.onUpdate((update) => {
        // Kann noch zur vorigen Canvas gehören oder zu einem anderen Feld.
        if (isOwnUpdate(update, { pane, path })) canvas.receive(update.state)
      }),
      services.canvas.onFiles((update) => {
        if (update.slot !== pane) return
        files.value = { ...files.value, ...update.files }
      })
    )
    canvasSlots.claim(pane, leave.confirmLeave)
    services.canvas.show({ slot: pane, path })
    sendWatched(true)
  }

  function stop(): void {
    guards.unregisterLeaveGuard(pane, leave.confirmLeave)
    for (const off of unsubscribe.splice(0)) off()
    if (canvasSlots.release(pane, leave.confirmLeave)) services.canvas.show({ slot: pane })
    leave.close()
  }

  return { start, stop }
}
