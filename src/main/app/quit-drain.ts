/**
 * Das Ende der App: Vor dem Schließen des PTY-Ports enden die `attach`-Prozesse,
 * unter Windows höchstens `waitMs` lang (`waitsForExitsOnQuit`). Danach lässt
 * der nächste `will-quit` das Ende zu, auch wenn ein Terminal nicht geantwortet
 * hat. Sonst bliebe ein Prozess ohne Fenster zurück.
 */
import type { PtyPort } from '../ports/pty'

interface QuitDrainDependencies {
  /** Unter macOS und Linux wartet nichts: Der Port hält keinen eigenen Prozess. */
  pty: Pick<PtyPort, 'waitsForExitsOnQuit' | 'shutdown'>
  detachAll(): void
  pendingExits(): Promise<void>[]
  quit(): void
  waitMs: number
  /** Für Tests ersetzbar. */
  wait?: (milliseconds: number) => Promise<void>
}

export function quitAfterTerminals(deps: QuitDrainDependencies): (event: { preventDefault(): void }) => void {
  const wait = deps.wait ?? ((milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds)))
  let draining = false
  let drained = false
  return (event) => {
    deps.detachAll()
    if (!deps.pty.waitsForExitsOnQuit) return
    const exits = deps.pendingExits()
    if (drained || !exits.length) return deps.pty.shutdown()
    event.preventDefault()
    if (draining) return
    draining = true
    void Promise.race([Promise.allSettled(exits), wait(deps.waitMs)]).then(() => {
      drained = true
      deps.pty.shutdown()
      deps.quit()
    })
  }
}
