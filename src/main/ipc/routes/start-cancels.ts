/**
 * Die laufenden Starts je Fenster und `requestId`, damit „Abbrechen“ am
 * laufenden Schritt genau einen abbricht (worktree-management/19). Je Route
 * einmal angelegt; ein Start meldet sich mit `end` ab.
 */
import type { ConnectionId } from '../../../shared/brands'
import type { Connection } from '../../ports/connection'

export function startCancels() {
  /** Nach der `id` der Seite: Dasselbe Fenster kann als anderes Objekt fragen. */
  const running = new Map<ConnectionId, Map<number, AbortController>>()
  return {
    /** Ein Start beginnt: sein Signal, und `end`, wenn er vorbei ist. */
    begin(page: Connection, requestId: number): { signal: AbortSignal; end(): void } {
      const controller = new AbortController()
      const ofPage = running.get(page.id) ?? new Map<number, AbortController>()
      running.set(page.id, ofPage.set(requestId, controller))
      return {
        signal: controller.signal,
        end() {
          if (ofPage.get(requestId) === controller) ofPage.delete(requestId)
          if (ofPage.size === 0 && running.get(page.id) === ofPage) running.delete(page.id)
        }
      }
    },
    /** „Abbrechen“: der Start mit `requestId` in diesem Fenster, wenn er noch läuft. */
    cancel(page: Connection, requestId: number): void {
      running.get(page.id)?.get(requestId)?.abort()
    }
  }
}
