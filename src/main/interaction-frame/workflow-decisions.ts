/**
 * Entscheidungen für Workflows (agent-driven-interactions/22, Q47): Die Interaktionsseiten beantworten dem
 * Workflow, ob eine benannte Entscheidung seinen Zweig freigibt. Nur lesen, nur die eigene Umgebung; was als
 * Freigabe gilt, entscheidet `decisionVerdict`.
 */
import type { AbsolutePath } from '../../shared/brands'
import { decisionVerdict } from '../../shared/interactions/decision-release'
import type { Interaction } from '../../shared/interactions/interaction'
import type { WorkflowDecisions } from '../ports/workflow-decisions'

interface DecisionParts {
  /** Die Interaktionen einer Umgebung, mit dem Ablauf (`interactionsOf` des Controllers). */
  interactionsOf(environmentId: string): readonly Interaction[]
  now?: () => number
}

export function createWorkflowDecisions(parts: DecisionParts): WorkflowDecisions {
  const now = parts.now ?? Date.now
  return {
    verdict: async (environment: AbsolutePath, interactionId, release) => {
      const found = parts
        .interactionsOf(environment)
        .find((item) => item.id === interactionId && item.owner.environmentId === environment)
      return decisionVerdict(found, release, now())
    }
  }
}
