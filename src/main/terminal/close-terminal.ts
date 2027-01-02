import type { SessionId } from '../../shared/brands'
import type { Failure } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import { endingOf, type Lifecycle, type LifecycleEvent } from '../../shared/terminal/terminal-lifecycle'
import type { Runtime } from './terminal-runtime'

export function terminalCloser(
  state: () => Lifecycle,
  runtimes: ReadonlyMap<number, Runtime>,
  dispatchTerminal: (event: LifecycleEvent) => void,
  terminalsEnded: (id: SessionId) => Promise<void>,
  detachIncomplete: () => Failure
) {
  return async function closeTerminal(
    sessionId: SessionId,
    confirmForce?: () => Promise<boolean>
  ): Promise<Failure | undefined> {
    dispatchTerminal({ type: 'close', sessionId })
    await terminalsEnded(sessionId)
    const pending = endingOf(state(), sessionId)
    if (!pending.length) return
    const pty = pending[0]!
    const runtime = runtimes.get(pty)
    if (pending.length !== 1 || runtime?.kind !== 'direct') return detachIncomplete()
    if ((await confirmForce?.()) && runtimes.get(pty) === runtime) {
      await waitForExit(runtime.pty, () => dispatchTerminal({ type: 'force-session', sessionId, pty }))
    }
    if (endingOf(state(), sessionId).length) return { kind: 'busy', message: messages().failures.stop.unresponsive }
  }
}
/** Die erste Wartefrist ist abgelaufen. Nur das echte Ende löst den Schreiber. */
async function waitForExit(pty: Runtime['pty'], force: () => void) {
  let done!: () => void
  const exit = new Promise<void>((resolve) => {
    done = resolve
  })
  const observed = pty.onExit(done)
  const timer = setTimeout(done, 2000)
  try {
    force()
    await exit
  } finally {
    clearTimeout(timer)
    observed.dispose()
  }
}
