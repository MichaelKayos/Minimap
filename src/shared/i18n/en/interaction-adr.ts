import type { InteractionAdrMessages } from '../de/interaction-adr'

export const interactionAdr: InteractionAdrMessages = {
  model: (version, revision) => `Model version ${version} · revision ${revision}`,
  noModel: 'No model',
  cost: (text) => `Drawback: ${text}`,
  revisitOpen: 'Open',
  modelChanged: 'Model changed, review the decision again',
  record: {
    status: (version) => `Status: Decided · from version ${version}`,
    model: (version, revision) => `Model: version ${version} · revision ${revision}`,
    noModel: 'Model: none named',
    options: 'Options',
    option: (label, cost) => `- **${label}**: ${cost}`,
    chosen: (label, cost) => `- **${label}** (chosen): ${cost}`,
    decision: 'Decision',
    cost: (text) => `Drawback: ${text}`,
    reason: 'Reason',
    revisit: 'Revisit',
    revisitOpen: 'Open'
  }
}
