/**
 * Die Terminals für den Systemmonitor (systemmonitor/02): je offenes Terminal
 * seine Kennung, Art, sein Fenster und die Prozesse darunter aus
 * `PtyHandle.tree` (terminal/74); dazu, wohin „Zeigen“ führt. Liest nur den
 * Zustand des Lebenszyklus und die Laufzeiten; ändert nichts, beendet nichts.
 */
import type { TerminalId } from '../../shared/brands'
import type { TerminalKind } from '../../shared/terminal'
import type { Lifecycle } from '../../shared/terminal/terminal-lifecycle'
import type { WindowConnection } from '../ports/connection'
import type { PtyProcess } from '../ports/pty'
import { targetOf, type TerminalTarget } from './terminal-control'
import type { Runtime } from './terminal-runtime'

type Runtimes = ReadonlyMap<number, Runtime>

/** Ein offenes Terminal mit den Prozessen darunter, zum Zeitpunkt der Abfrage. */
export interface TerminalTree {
  terminalId: TerminalId
  kind: TerminalKind
  /** Das Fenster, das das Terminal zeigt. */
  owner: WindowConnection
  /** Nur bei einer Shell: ihr Name, sonst der Agent oder das Programm der Shell (`zsh`). */
  label?: string
  /**
   * Die Prozesse unter dem Prozess des Terminals, ohne ihn selbst
   * (`PtyHandle.tree`); `undefined`: ließ sich nicht feststellen.
   */
  processes: readonly PtyProcess[] | undefined
}

/** Ein Terminal, das „Zeigen“ erreicht: sein Fenster und was es dort ist. */
export interface TerminalToShow {
  owner: WindowConnection
  target: TerminalTarget
}

/** Die offenen Terminals: Sessions, Start-Terminals und Shells, die noch laufen; endende fehlen. */
function openTerminals(lifecycle: Lifecycle, runtimes: Runtimes): Array<{ runtime: Runtime; target: TerminalTarget }> {
  return [...runtimes.entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([pty, runtime]) => {
      const target = targetOf(lifecycle, runtime.terminalId)
      if (!target || lifecycle.shells[pty]?.exited !== undefined || lifecycle.shells[pty]?.ending) return []
      return [{ runtime, target }]
    })
}

const labelOf = ({ shellInfo }: Runtime): string | undefined =>
  shellInfo && (shellInfo.name ?? shellInfo.agent ?? shellInfo.shell)

/**
 * Leistungsvertrag (systemmonitor/02): je Aufruf genau eine Abfrage von
 * `tree('recent')` je Terminal, alle zugleich; unter Unix teilen sie sich so
 * eine Abfrage von `ps`, auch mit der Prozessliste des Systems (terminal/74).
 */
export function terminalTreesOf(lifecycle: Lifecycle, runtimes: Runtimes): Promise<TerminalTree[]> {
  return Promise.all(
    openTerminals(lifecycle, runtimes).map(async ({ runtime }) => {
      const label = labelOf(runtime)
      return {
        terminalId: runtime.terminalId,
        kind: runtime.kind,
        owner: runtime.owner,
        ...(label !== undefined && { label }),
        processes: await runtime.pty.tree('recent')
      }
    })
  )
}

/** Wohin „Zeigen“ für dieses Terminal führt; `undefined`, wenn es nicht (mehr) offen ist. */
export function terminalToShowOf(
  lifecycle: Lifecycle,
  runtimes: Runtimes,
  terminalId: TerminalId
): TerminalToShow | undefined {
  const open = openTerminals(lifecycle, runtimes).find(({ runtime }) => runtime.terminalId === terminalId)
  return open && { owner: open.runtime.owner, target: open.target }
}
