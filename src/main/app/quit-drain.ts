/**
 * Die Terminals beim Ende der App, zwei Schritte des Ablaufs beim
 * Beenden (`quit-flow.ts`): Zuerst enden alle `attach`-Prozesse. Muss der PTY-Port
 * vor seinem Schließen auf sie warten (unter Windows, `waitsForExitsOnQuit`),
 * wartet das Beenden höchstens `waitMs` ab dem Trennen. Danach endet die App,
 * auch wenn ein Terminal nicht geantwortet hat; sonst bliebe ein Prozess ohne
 * Fenster zurück.
 */
import type { PtyPort } from '../ports/pty'

interface QuitDrainDependencies {
  /** Unter macOS und Linux wartet nichts: Der Port hält keinen eigenen Prozess. */
  pty: Pick<PtyPort, 'waitsForExitsOnQuit'>
  detachAll(): void
  pendingExits(): Promise<void>[]
  waitMs: number
  /** Für Tests ersetzbar. */
  wait?: (milliseconds: number) => Promise<void>
}

export interface TerminalDrain {
  /** Trennt alle Terminals; die Wartezeit läuft ab hier. */
  detach(): void
  /** Ein Versprechen, solange auf Terminals zu warten ist, sonst nichts. */
  settled(): Promise<void> | undefined
}

export function terminalDrain(deps: QuitDrainDependencies): TerminalDrain {
  const wait = deps.wait ?? ((milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds)))
  let settled: Promise<void> | undefined
  return {
    detach() {
      deps.detachAll()
      if (!deps.pty.waitsForExitsOnQuit) return
      const exits = deps.pendingExits()
      if (exits.length) settled = Promise.race([Promise.allSettled(exits).then(() => {}), wait(deps.waitMs)])
    },
    settled: () => settled
  }
}
