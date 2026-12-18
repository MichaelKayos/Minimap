/**
 * Einem Terminal im Fenster folgen (terminal/77, ADR 0026 Q37): Das Fenster
 * wählt für jedes Öffnen eine Verbindung und meldet sich für sie an, bevor es
 * öffnet. Der Kern nennt mit `terminal.opened` Kennung und Art, vor jeder
 * Ausgabe dieser Verbindung; ab dann gelten `data` und `exit` unter der
 * Kennung. Für jede Art gleich, für die Hüllen um xterm (terminal/79).
 */
import type { ContractApi } from '../../../shared/contract'
import type { TerminalData, TerminalExit, TerminalOpened } from '../../../shared/terminal'

type TerminalCalls = Pick<ContractApi['terminal'], 'onOpened' | 'onData' | 'onExit'>

export interface TerminalListeners {
  /** Vor jeder Ausgabe: Ab hier gelten Schreiben, Größe und Quittung mit dieser Kennung. */
  opened?(opened: TerminalOpened): void
  data(data: TerminalData): void
  exit(exit: TerminalExit): void
}

/** Hört für `connection` auf das Terminal; das Ergebnis meldet alles wieder ab. */
export function followTerminal(calls: TerminalCalls, connection: string, listeners: TerminalListeners): () => void {
  let stops: (() => void)[] = []
  const stopOpened = calls.onOpened(connection, (opened) => {
    for (const stop of stops) stop()
    stops = [calls.onData(opened.terminalId, listeners.data), calls.onExit(opened.terminalId, listeners.exit)]
    listeners.opened?.(opened)
  })
  return () => {
    stopOpened()
    for (const stop of stops) stop()
  }
}
