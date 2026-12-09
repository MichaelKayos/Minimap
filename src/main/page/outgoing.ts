/**
 * Was der Hauptprozess der Oberfläche schickt, gegen den Vertrag geprüft: nur
 * im Entwicklungs-Build und in Vitest, nie im ausgelieferten (ADR 0014). Ein
 * Fehler geht ins Protokoll; geschickt wird trotzdem, denn die Oberfläche
 * vertraut dem Hauptprozess (ADR 0002).
 */
import type * as v from 'valibot'
import { outgoingProblem, type EventEntry, type RequestEntry } from '../../shared/contract/define'

declare global {
  // Wie in `vite/client`: Vite setzt den Wert beim Bauen ein, im ausgelieferten Build `false`.
  interface ImportMetaEnv {
    DEV: boolean
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv
  }
}

/** Ruft `report` mit dem Befund, wenn `value` nicht zum Eintrag passt. Ohne Wirkung im ausgelieferten Build. */
export function checkOutgoing(
  entry: RequestEntry<v.GenericSchema, unknown> | EventEntry<unknown>,
  value: unknown,
  report: (problem: Error) => void
): void {
  if (!import.meta.env.DEV) return
  const problem = outgoingProblem(entry, value)
  if (problem) report(new Error(problem))
}
