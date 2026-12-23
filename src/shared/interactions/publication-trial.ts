/**
 * Der Prüflauf einer Custom-Seite (agent-driven-interactions/12, Q30): Der Entwurf lädt in einem
 * isolierten Gast mit synthetischem Rückweg, nacheinander in den Breiten `TRIAL_WIDTHS`. Ergebnis
 * sind nur Zählungen und Ja/Nein, nie Text der Seite oder einer Meldung („Keine Diagnose mit
 * Nutzdaten“). Testantworten zählen nie: Ein Vorschlag des Prüfgastes erreicht weder den Rahmen
 * noch den Controller. Hier nur die reine Übersetzung in Befunde; den Lauf führt der Port
 * `PackageTrial` aus (`src/main/ports/package-trial.ts`).
 */
import type { FindingInput } from './publication-report'

/** Was ein Prüflauf beobachtet hat. */
export interface TrialOutcome {
  /** Der Einstieg lud ohne Fehler. */
  loaded: boolean
  /** Skriptfehler während des Laufs. */
  errors: number
  /** Anfragen, die der Gast abgewiesen bekam (Netz, fremdes Schema, Datei außerhalb). */
  blocked: number
  /** Das SDK lag vor und `minimap.select` war aufrufbar. */
  answerPath: boolean
  /** Je geprüfter Breite, ob der Inhalt waagrecht überläuft. */
  widths: readonly { width: number; overflow: boolean }[]
}

/** Die Befunde eines Prüflaufs. */
export function trialFindings(outcome: TrialOutcome): FindingInput[] {
  if (!outcome.loaded) return [{ kind: 'load_failed' }]
  return [
    ...(outcome.errors > 0 ? [{ kind: 'runtime_error' as const }] : []),
    ...(outcome.blocked > 0 ? [{ kind: 'foreign_resource' as const }] : []),
    ...(outcome.answerPath ? [] : [{ kind: 'no_answer_path' as const }]),
    ...outcome.widths.filter((step) => step.overflow).map((step) => ({ kind: 'overflow' as const, width: step.width }))
  ]
}
