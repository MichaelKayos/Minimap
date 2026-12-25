/**
 * Der eine Weg zu einem Abo der Zustellung (AGENT-35): Ein Fenster kennt seinen Ordner, die Zustellung den Stamm, in
 * dem dieser Prozess schreibt. Während eines Commits (`.git/index.lock`), oder solange ein anderer Prozess dort
 * schreibt, ist der Stamm nicht zu bekommen; dann fragt dieses Modul von selbst erneut, bis das Fenster schließt. Ein
 * Ordner, zu dem es keinen gibt (`conflict`), bleibt ohne Abo.
 *
 * - **Nichts startet nach einem Notstopp:** Kam er, während das Abo noch wartete, konnte niemand die Pause dieses
 *   Ordners speichern. Die Zustellung beginnt dort dann pausiert (`stopped`).
 * - **Der Agent weiß es:** Findet er den Stamm vor der Zustellung (`arrived`), fragt das Abo sofort nach. Scheitert
 *   auch das, sagt `waits`, dass dort noch nicht zugestellt wird.
 */
import type { AbsolutePath } from '../../shared/brands'
import { createRetry } from '../../shared/util/retry'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { InboxCoordinator } from './coordinator'
import type { InboxRoot } from './inbox-root'

interface FollowParts {
  /** Wie viele Notstopps es schon gab. */
  stops(): number
  /** Ein Notstopp gilt auch in diesem Stamm, den die Zustellung noch nicht kennt. */
  stopped(root: AbsolutePath): void
  /** `waits` sagt zu diesem Stamm jetzt etwas anderes. */
  changed(root: AbsolutePath): void
  log: Pick<Logger, 'error'>
}

interface Waiting {
  context: AbsolutePath
  /** Der Stamm, wenn ihn inzwischen ein anderer fand. */
  root?: AbsolutePath
  /** Auch danach war er hier nicht zu bekommen. */
  refused: boolean
  now(): void
  stop(): void
}

export function createDeliveryFollows({ stops, stopped, changed, log }: FollowParts) {
  const waiting = new Set<Waiting>()

  /** Ruft `start` einmal, sobald der Stamm zu `context` feststeht; was es zurückgibt, endet mit dem Ergebnis hier. */
  function follow(
    coordinator: Pick<InboxCoordinator, 'holding'>,
    context: AbsolutePath,
    start: (found: InboxRoot) => Disposable | void
  ): Disposable {
    const before = stops()
    let started: Disposable | void = undefined
    let asking = false
    let reported = false
    /** Einmal je Abo: Ein bleibender Fehler schriebe sonst alle 30 s dieselbe Zeile. */
    function failed(error: unknown) {
      if (!reported) log.error('Inbox-Stamm prüfen', error)
      reported = true
      return { reason: 'unavailable' } as const
    }
    const retry = createRetry(() => void ask().catch(failed), Infinity)
    const entry: Waiting = {
      context,
      refused: false,
      now() {
        retry.stop()
        void ask().catch(failed)
      },
      stop() {
        waiting.delete(entry)
        retry.stop()
      }
    }

    async function ask(): Promise<void> {
      if (asking) return
      asking = true
      const found = await coordinator.holding(context).catch(failed)
      asking = false
      if (!waiting.has(entry)) return
      if ('reason' in found && (found.reason === 'unavailable' || found.reason === 'busy')) {
        entry.refused = !!entry.root
        if (entry.root) changed(entry.root)
        return retry.later()
      }
      waiting.delete(entry)
      if ('reason' in found) return
      if (stops() !== before) stopped(found.value.root)
      started = start(found.value)
    }

    waiting.add(entry)
    entry.now()
    return {
      dispose() {
        entry.stop()
        started?.dispose()
      }
    }
  }

  return {
    follow,
    /** Der Stamm zu diesem Ordner steht fest: Wartende Abos fragen sofort noch einmal. */
    arrived(context: AbsolutePath, root: AbsolutePath): void {
      for (const entry of waiting) {
        if (entry.context !== context) continue
        entry.root = root
        entry.now()
      }
    },
    waits: (root: AbsolutePath): boolean => [...waiting].some((entry) => entry.refused && entry.root === root),
    /** Die Zustellung endet: Niemand fragt mehr. */
    dispose(): void {
      for (const entry of [...waiting]) entry.stop()
    }
  }
}
