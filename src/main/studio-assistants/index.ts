/**
 * Einstieg von src/main/studio-assistants (erweiterungen/30): Interviews, Personas, Ideen und Recherche-Pool, die
 * Assistenten des Studios. Kern bis zu ihrer eigenen Kern-Erweiterung (erweiterungen/31); sie kennen das Studio
 * nicht, nur den Ordner `.minimap/studio` (`src/shared/studio/folder.ts`) und die Anbieter.
 */
export { ideaGuidanceHash, ideaHistory, previousIdea, saveIdea } from './idea-files'
export { generateIdea, researchIdea } from './ideation'
export { listPersonas, savePersona } from './personas'
export { accessResearchPool } from './research-pool'
export { interviewStore } from './interview-store'
export { interviewTurn } from './interview-turn'

export { bindEvidence, readEvidence, validSources } from './persona-evidence'
export { localDraft } from './persona-drafts'

import type { ProviderPolicy, ProviderRegistry } from '../providers'
export interface ModelSources {
  providers?: Pick<ProviderRegistry, 'resolve'>
  policy?: Pick<ProviderPolicy, 'allows'>
}
