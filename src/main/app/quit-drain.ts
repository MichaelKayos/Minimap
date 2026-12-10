/**
 * Die Terminals beim Ende der App, zwei Schritte des Ablaufs beim
 * Beenden (`quit-flow.ts`): Zuerst enden alle `attach`-Prozesse. Muss der PTY-Port
 * vor seinem Schließen auf sie warten (`waitsForExitsOnQuit`, seit terminal/25
 * auf allen Systemen), wartet das Beenden höchstens `waitMs` ab dem Trennen. Danach endet die App,
 * auch wenn ein Terminal nicht geantwortet hat; sonst bliebe ein Prozess ohne
 * Fenster zurück.
 */
import type { PtyPort } from '../ports/pty'
import type { Shutdown } from './lifecycle'

interface QuitDrainDependencies {
  /** Ob gewartet wird, sagt der Port; ein Port ohne eigene Prozesse wartet nicht. */
  pty: Pick<PtyPort, 'waitsForExitsOnQuit'>
  detachAll(): void
  pendingExits(): Promise<void>[]
  waitMs: number
  /** Für Tests ersetzbar. */
  wait?: (milliseconds: number) => Promise<void>
}

interface TerminalDrain {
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

/**
 * Meldet die Terminals beim Beenden in der Liste an (`lifecycle.ts`). Die
 * Schritte laufen vom jüngsten Eintrag zum ältesten: zuerst `terminals.detach`,
 * dann `meanwhile` der Reihe nach (etwa die Aufzeichnung speichern), zuletzt
 * `terminals.settle`. So läuft die Wartezeit ab dem Trennen, auch während `meanwhile`.
 */
export function ownTerminalDrain(
  own: (resource: Shutdown) => unknown,
  drain: TerminalDrain,
  meanwhile: readonly Shutdown[]
): void {
  own({ name: 'terminals.settle', shutdown: () => drain.settled() })
  for (const resource of [...meanwhile].reverse()) own(resource)
  own({ name: 'terminals.detach', shutdown: () => drain.detach() })
}
