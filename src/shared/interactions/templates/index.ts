/**
 * Der lokale Katalog der Standardvorlagen (agent-driven-interactions/13; Q42 mit Quiz aus E2, Q43, Q68): elf
 * Vorlagen in der Reihenfolge aus Q42, dazu Suche (`search.ts`) und Instanziierung (`instantiate.ts`). Die
 * MCP-Werkzeuge list_templates, get_template und create_from_template bedient `src/main/interaction-mcp/catalog.ts`;
 * die Oberfläche zeigt die Liste unter „Komponenten“. Rein, ohne Dateisystem und ohne Modellaufruf.
 */
import { refuse, type Refusal } from '../reasons'
import { DECISION_TEMPLATES } from './decisions'
import { LEARNING_TEMPLATES } from './learning'
import type { InteractionTemplate } from './template'

export { TEMPLATE_GOALS, TEMPLATE_SCOPES, USER_TEMPLATE_SCOPES } from './template'
export type { InteractionTemplate, TemplateGoal, TemplateScope, UserTemplateScope } from './template'

/** Die IDs der Standardvorlagen in der Reihenfolge aus Q42, das Quiz zuletzt; die Oberfläche nennt sie im Katalog. */
export const STANDARD_TEMPLATE_IDS = [
  'decision',
  'compare',
  'grilling',
  'architecture',
  'wizard',
  'ranking',
  'review',
  'report',
  'matrix',
  'diff',
  'quiz'
] as const

export type StandardTemplateId = (typeof STANDARD_TEMPLATE_IDS)[number]

const order = (id: string): number => STANDARD_TEMPLATE_IDS.findIndex((known) => known === id)

/** Die Standardvorlagen: die zehn Anwendungsfälle aus Q42 und das Quiz (E2). */
export const STANDARD_TEMPLATES: readonly InteractionTemplate[] = [...DECISION_TEMPLATES, ...LEARNING_TEMPLATES].sort(
  (a, b) => order(a.id) - order(b.id)
)

/** Die Vorlage mit genau dieser ID und Fassung; keine stille Umstellung auf eine neuere (komponenten.md). */
export function templateOf(id: string, version: number): InteractionTemplate | Refusal<'unsupported'> {
  const found = STANDARD_TEMPLATES.find((template) => template.id === id)
  if (!found) return refuse('unsupported', '/id')
  return found.version === version ? found : refuse('unsupported', '/version')
}
