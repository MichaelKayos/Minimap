/**
 * Was der Hauptprozess der Oberfläche schickt, gegen den Vertrag geprüft
 * (ADR 0014). Wie, hängt am Build (`OutgoingCheck`, technik/171): In Vitest
 * wirft eine Abweichung, damit ein Test scheitert; im Entwicklungs-Build und im
 * E2E-Build geht sie ins Protokoll, und im E2E-Lauf lässt sie die Stufe
 * scheitern (`tests/e2e/run.mjs`); im ausgelieferten Build wird nicht geprüft.
 * Wo protokolliert wird, geht die Nachricht trotzdem hinaus, denn die
 * Oberfläche vertraut dem Hauptprozess (ADR 0002).
 */
import type * as v from 'valibot'
import { outgoingProblem, type EventEntry, type RequestEntry } from '../../shared/contract/define'

declare global {
  // Wie in `vite/client`: Vite setzt die Werte beim Bauen ein, im ausgelieferten Build `DEV` als `false`.
  interface ImportMetaEnv {
    DEV: boolean
    MODE: string
    /** Nur im E2E-Build gesetzt, auf `log` (tests/e2e/build/electron.vite.config.ts). */
    MINIMAP_CHECK_OUTGOING?: string | undefined
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv
  }
}

/** `throw`: Vitest. `log`: Entwicklungs- und E2E-Build. `off`: der ausgelieferte Build. */
export type OutgoingCheck = 'throw' | 'log' | 'off'

/** Die Art dieses Builds. */
export function outgoingCheckOf(env: Pick<ImportMetaEnv, 'DEV' | 'MODE' | 'MINIMAP_CHECK_OUTGOING'>): OutgoingCheck {
  if (env.MODE === 'test') return 'throw'
  return env.DEV || env.MINIMAP_CHECK_OUTGOING === 'log' ? 'log' : 'off'
}

// Je Feld einzeln: Vite setzt `define` nur für den ganzen Ausdruck `import.meta.env.<Name>` ein.
const buildCheck = outgoingCheckOf({
  DEV: import.meta.env.DEV,
  MODE: import.meta.env.MODE,
  MINIMAP_CHECK_OUTGOING: import.meta.env.MINIMAP_CHECK_OUTGOING
})

/**
 * Prüft `value` gegen den Eintrag. Passt er nicht, wirft es (`throw`) oder ruft
 * `report` mit dem Befund (`log`); `off` prüft nicht. `check` nur für Tests.
 */
export function checkOutgoing(
  entry: RequestEntry<v.GenericSchema, unknown> | EventEntry<unknown>,
  value: unknown,
  report: (problem: Error) => void,
  check: OutgoingCheck = buildCheck
): void {
  if (check === 'off') return
  const problem = outgoingProblem(entry, value)
  if (!problem) return
  if (check === 'throw') throw new Error(problem)
  report(new Error(problem))
}
