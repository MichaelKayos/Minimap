/**
 * Die Zeile unter einem Vorschlag des Assistenten (`AssistantProposal.vue`, infrastructure/24: vorher ein `switch` in der
 * Komponente): der neue Name, die Anweisung, die Bedingung oder bei einer Aufgabe Art, Name, Agent, Skill und Prompt.
 */
import type { Suggestion } from '../../../shared/workflows/assistant'

type Change = Suggestion['change']

export function proposalSummary(op: Change, kinds: Record<Extract<Change, { kind: 'task' }>['type'], string>): string {
  switch (op.kind) {
    case 'rename':
      return op.name
    case 'instruction':
      return op.prompt
    case 'condition':
      return op.condition
    case 'task':
      return [kinds[op.type], op.name, op.agentId, op.skill, op.prompt].filter(Boolean).join(' · ')
  }
}
