/**
 * In welcher Reihenfolge die Terminals anhängen (`attach-queue.ts`), für den
 * Store der Terminals (oberflaechen-architektur/03): Felder zuerst, dann die
 * Kacheln, wie das Raster sie zeigt. Nur das Setup von `terminals.ts` ruft sie.
 */
import { shallowReactive, shallowRef, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { api } from '../app/api'
import { attachLimitFor, attachTurns, turnKey } from '../sessions/attach-queue'
import { useViewStore } from './view'

/** `attemptOf`: der laufende Versuch der Session. */
export function useAttachTurns(attemptOf: (sessionId: SessionId) => number) {
  const view = useViewStore()
  /** Die Sessions des Rasters in ihrer Reihenfolge, wie die Ansicht sie zeigt. */
  const tileOrder = shallowRef<SessionId[]>([])
  /** Kacheln, die gerade im sichtbaren Teil des Rasters liegen. */
  const visibleTiles = shallowReactive(new Set<SessionId>())
  /** Terminals, die noch warten, bis sie anhängen dürfen (`attach-queue.ts`), nach `turnKey`. */
  const waitingTurns = shallowReactive(new Set<string>())
  const turns = attachTurns(
    attachLimitFor(api.host),
    () => ({ fields: view.terminalIds, tileOrder: tileOrder.value, visibleTiles }),
    waitingTurns
  )
  watch([() => view.terminalIds, tileOrder, () => [...visibleTiles]], () => turns.update())

  /** Wartet die Session mit ihrem Terminal noch aufs Anhängen? */
  const waitsForTurn = (sessionId: SessionId): boolean => turns.waitsForTurn(sessionId, attemptOf(sessionId))
  function setTileOrder(sessionIds: SessionId[]): void {
    tileOrder.value = sessionIds
  }
  function setTileVisible(sessionId: SessionId, visible: boolean): void {
    if (visible) visibleTiles.add(sessionId)
    else visibleTiles.delete(sessionId)
  }

  return {
    turnKey,
    waitsForTurn,
    attachTurn: turns.attachTurn,
    attachDone: turns.attachDone,
    setTileOrder,
    setTileVisible
  }
}
