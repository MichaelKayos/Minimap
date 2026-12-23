/**
 * Port „Entscheidungen für Workflows“ (agent-driven-interactions/22, Q47, architektur.md „Wiederverwendung“): Ein
 * wartender Workflow-Zweig fragt nach dem Stand einer benannten Entscheidung, ohne den Speicher der
 * Interaktionsseiten zu kennen oder zu beschreiben. Die Interaktionsseiten bieten ihn über den Behälter der Beiträge;
 * abgeschaltet fehlt er, und kein Zweig rückt vor.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { DecisionRelease, DecisionVerdict } from '../../shared/interactions/decision-release'

export interface WorkflowDecisions {
  /** Der Stand der Entscheidung `interactionId` dieser Umgebung; eine fremde oder unbekannte ist `open`/`missing`. */
  verdict(environment: AbsolutePath, interactionId: string, release: DecisionRelease): Promise<DecisionVerdict>
}
