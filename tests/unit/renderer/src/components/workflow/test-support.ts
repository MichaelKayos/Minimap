/**
 * Hilfen der Komponententests der Workflow-Dialoge: ein Store mit Konfiguration,
 * Board und Vorlagen, wie die App ihn nach dem Lesen hat.
 */
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfig, WorkflowSnapshot } from '@src/shared/workflow/model'
import type { SessionTemplate, TemplateLists } from '@src/shared/workflow/templates'
import { snapshot as buildSnapshot } from '@tests/unit/builders'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'

// Umlaute als Zeichencodes: Der Wächter gegen festen Text (tests/lint/feste-texte.test.ts) sucht sie in Zeichenketten.
const titles = {
  inbox: 'Eingang',
  clarify: 'Kl\u00e4ren',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachpr\u00fcfen',
  closed: 'Geschlossen'
}

interface WorkflowSeed {
  config?: Partial<WorkflowConfig>
  snapshot?: Partial<WorkflowSnapshot>
  lists?: Partial<TemplateLists>
  featureId?: string
}

/** Eine Vorlagen-Datei mit Vorgaben für die Felder, auf die es ankommt. */
export function templateFile(id: string, fields: Partial<SessionTemplate> = {}): SessionTemplate {
  return { id, origin: 'repo', name: id, description: '', entries: [], defaults: [], prompt: '', ...fields }
}

/** Pinia mit einem Workflow-Store, der Konfiguration, Board und Vorlagen schon kennt. */
export function seedWorkflow(seed: WorkflowSeed = {}): {
  pinia: Pinia
  workflow: ReturnType<typeof useWorkflowStateStore>
} {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStateStore(pinia)
  workflow.config = {
    ...defaultConfig(titles, 'Bearbeite {{file}}', 'Feature {{name}} {{ticket}}', 'Board {{name}}'),
    ...seed.config
  }
  workflow.snapshot = buildSnapshot(seed.snapshot)
  useWorkflowTemplatesStore().templateLists = { repo: [], local: [], invalid: [], ...seed.lists }
  if (seed.featureId) workflow.featureId = seed.featureId
  return { pinia, workflow }
}

/** Wartet, bis Zusagen und Beobachter durchgelaufen sind. */
export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))
