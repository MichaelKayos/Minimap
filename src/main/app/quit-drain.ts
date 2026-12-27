/**
 * Die Terminals beim Ende der App, zwei Schritte des Ablaufs beim
 * Beenden (`quit-flow.ts`): Zuerst enden alle `attach`-Prozesse. Muss der PTY-Port
 * vor seinem Schließen auf sie warten (`waitsForExitsOnQuit`, seit terminal/25
 * auf allen Systemen), wartet das Beenden höchstens `waitMs` ab dem Trennen. Danach endet die App,
 * auch wenn ein Terminal nicht geantwortet hat; sonst bliebe ein Prozess ohne
 * Fenster zurück.
 */
import type { PlatformId } from '../ports/host-platform'
import type { PtyPort } from '../ports/pty'
import type { Shutdown } from './lifecycle'

/**
 * So lange wartet das Beenden höchstens auf die Terminals. Windows: 5 s, dann
 * endet der Helfer trotzdem. macOS und Linux: 3 s, wie für Shells entschieden
 * (`shell.md`, Entscheidung 15; terminal/54): Die Terminals laufen dort im
 * Hauptprozess; was danach noch lebt, beendet `shutdown` hart.
 */
export function quitWaitMs(platform: PlatformId): number {
  return platform === 'win32' ? 5_000 : 3_000
}

interface QuitDrainDependencies {
  pty: Pick<PtyPort, 'waitsForExitsOnQuit' | 'beginQuit'>
  detachAll(): void
  pendingExits(): Promise<void>[]
  waitMs: number
  /** Für Tests ersetzbar. */
  wait?: (milliseconds: number) => Promise<void>
}

interface TerminalDrain {
  /** Trennt alle Terminals; die Wartezeit läuft ab hier, und der Port weiß davon (`beginQuit`). */
  detach(): void
  /** Ein Versprechen, solange auf Terminals zu warten ist, sonst nichts. */
  settled(): Promise<void> | undefined
}

export function terminalDrain(deps: QuitDrainDependencies): TerminalDrain {
  const wait = deps.wait ?? ((milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds)))
  let settled: Promise<void> | undefined
  return {
    detach() {
      deps.pty.beginQuit()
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
 * `afterwards` kommt gleich danach, solange Git, Sessions und App-Daten noch leben
 * (Sandboxes löschen, sandbox-projekt/09: Eine Shell hielte ihren Ordner sonst fest).
 */
export function ownTerminalDrain(
  own: (resource: Shutdown) => unknown,
  drain: TerminalDrain,
  meanwhile: readonly Shutdown[],
  afterwards?: Shutdown
): void {
  if (afterwards) own(afterwards)
  own({ name: 'terminals.settle', shutdown: () => drain.settled() })
  for (const resource of [...meanwhile].reverse()) own(resource)
  own({ name: 'terminals.detach', shutdown: () => drain.detach() })
}

/** Die Terminals der App beim Beenden: trennen, `meanwhile` ausführen, höchstens `quitWaitMs` warten, dann `afterwards`. */
export function ownQuitDrain(
  own: (resource: Shutdown) => unknown,
  parts: {
    pty: QuitDrainDependencies['pty']
    terminals: { detachAllTerminals(): void; pendingTerminalExits(): Promise<void>[] }
    platform: PlatformId
  },
  meanwhile: readonly Shutdown[],
  afterwards?: Shutdown
): void {
  const { pty, terminals, platform } = parts
  const drain = terminalDrain({
    pty,
    detachAll: terminals.detachAllTerminals,
    pendingExits: terminals.pendingTerminalExits,
    waitMs: quitWaitMs(platform)
  })
  ownTerminalDrain(own, drain, meanwhile, afterwards)
}
