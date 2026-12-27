/**
 * Zustände des Clickdummys cli-aufrufe/37. Ein Zustand wählt den Reiter, den Kontext der Beispielwerte (`daten.ts`),
 * den Filter und, für „Verweis“, die Variable, zu der „Aufruf“ springt.
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { TemplateUseId } from '@src/shared/template-variables/types'
import type { ContextScenario } from './daten'
import type { TemplatesTab } from './variable-view'

export interface Scenario {
  label: string
  tab: TemplatesTab
  context: ContextScenario
  query?: string
  use?: TemplateUseId
  /** Springt zu dieser Variable, wie der Verweis aus „Aufruf“ (Q23). */
  reveal?: string
}

const FULL: ContextScenario = { ticket: true, git: true }

export const SCENARIOS: Record<string, Scenario> = {
  katalog: { label: 'Katalog: Ticket gewählt, Git-Repository', tab: 'variables', context: FULL },
  'ohne-ticket': { label: 'Kein Ticket gewählt: Ticket, Feature, Epic leer', tab: 'variables', context: { ticket: false, git: true } },
  'kein-repository': {
    label: 'Kein Git-Repository: Branch und Basis leer',
    tab: 'variables',
    context: { ticket: true, git: false }
  },
  worktree: { label: 'Im Worktree: Worktree, Branch, Basis', tab: 'variables', context: { ...FULL, worktree: true } },
  verweis: { label: 'Verweis aus „Aufruf“ auf {{branch}}', tab: 'variables', context: FULL, reveal: 'branch' },
  aufruf: { label: 'Filter: verfügbar in „Aufruf“', tab: 'variables', context: FULL, use: 'cli' },
  'keine-treffer': { label: 'Filter ohne Treffer', tab: 'variables', context: FULL, query: 'tiket' },
  entwurf: { label: 'Entwurf einer Vorlage: bekannt, Baustein, unbekannt', tab: 'templates', context: FULL }
}

export const states: Record<string, string> = Object.fromEntries(
  Object.entries(SCENARIOS).map(([name, scenario]) => [name, scenario.label])
)

export const edgeCases: Record<string, EdgeCase> = {}

export const hint =
  'Zustände wählen Reiter, Kontext und Filter. Namen, Orte und Beispielwerte kommen aus dem echten Verzeichnis ' +
  '(src/shared/template-variables/) und seinen Resolvern; der Kontext ist erfunden (daten.ts). „Entwurf“: die ' +
  'Vorlage „Ticket mit Branch“; ein Klick auf eine bekannte Variable springt in den Katalog. Lastdaten: lange Werte, ' +
  'zwölf Referenzen, ein Epic mit zwölf Features.'
