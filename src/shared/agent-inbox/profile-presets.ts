/** Gemeinsame Rollen für Einrichtung und Oberflächen. Texte holt die jeweilige Sprache aus inboxProfile. */
export const profilePresets = {
  architecture: ['architect', 'architecture'],
  review: ['reviewer', 'review'],
  test: ['tester', 'test'],
  implementation: ['implementer', 'implementation'],
  research: ['researcher', 'research'],
  documentation: ['writer', 'documentation'],
  coordination: ['coordinator', 'coordination'],
  chiefOfStaff: ['chief-of-staff', 'coordination'],
  orchestrator: ['orchestrator', 'coordination']
} as const
export type ProfilePreset = keyof typeof profilePresets

export const defaultAgents = ['chiefOfStaff', 'orchestrator'] as const satisfies readonly ProfilePreset[]
export type DefaultAgent = (typeof defaultAgents)[number]

export function presetRights(id: ProfilePreset) {
  return id === 'implementation' || id === 'documentation' ? 'edit' : 'read-only'
}
