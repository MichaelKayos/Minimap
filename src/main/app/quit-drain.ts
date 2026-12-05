/**
 * Das Ende der App unter Windows: Vor dem Ende des PTY-Helfers enden die
 * `attach`-Prozesse, höchstens `waitMs` lang. Danach lässt der nächste
 * `will-quit` das Ende zu, auch wenn ein Terminal nicht geantwortet hat.
 * Sonst bliebe ein Prozess ohne Fenster zurück.
 */
export interface QuitDrainDependencies {
  /** Unter macOS gibt es keinen Helfer: nichts zu warten. */
  usesHelper: boolean
  detachAll(): void
  pendingExits(): Promise<void>[]
  stopHelper(): void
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
    if (!deps.usesHelper) return
    const exits = deps.pendingExits()
    if (drained || !exits.length) return deps.stopHelper()
    event.preventDefault()
    if (draining) return
    draining = true
    void Promise.race([Promise.allSettled(exits), wait(deps.waitMs)]).then(() => {
      drained = true
      deps.stopHelper()
      deps.quit()
    })
  }
}
