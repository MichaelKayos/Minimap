import { CORE_DEFAULT_AGENTS } from '../agent-profiles/default-agents'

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

// Die Vorgaben der Rollenwahl gehören dem Kern (erweiterungen/26); jede ist auch ein Preset der Inbox.
CORE_DEFAULT_AGENTS satisfies readonly ProfilePreset[]

export function presetRights(id: ProfilePreset) {
  return id === 'implementation' || id === 'documentation' ? 'workspace' : 'read-only'
}
