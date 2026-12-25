/**
 * Die Namen der Interaktionsseiten in der Agenten-API (agenten-zugriff/26, ADR 0047, Entscheidung 2): je Werkzeug des
 * Controllers seine Operation am Server `minimap`. Beschreibungen und Doku nennen die Werkzeuge des Controllers und
 * werden hier übersetzt.
 */
import { toolNameOf } from '../agent-api/define-operation'
import { isRecord } from '../util/as-object'
import { INTERACTION_TOOLS, isInteractionTool, type InteractionTool } from './mcp'

/** Je Werkzeug die Kennung seiner Operation. Umbenennen erhöht die Hauptnummer der Agenten-API. */
export const OPERATION_OF_TOOL = {
  get_capabilities: 'interactions.capabilities',
  create_interaction: 'interactions.create',
  update_interaction: 'interactions.update',
  wait_for_response: 'interactions.wait',
  get_response: 'interactions.responses',
  get_state: 'interactions.state',
  list_interactions: 'interactions.list',
  close_interaction: 'interactions.close',
  list_templates: 'interactions.templates',
  get_template: 'interactions.template',
  create_from_template: 'interactions.create-from-template',
  get_docs: 'interactions.docs',
  define_component: 'interactions.define-component'
} as const satisfies Record<InteractionTool, `interactions.${string}`>

const OLD_TOOLS = new RegExp(`\\b(?:${INTERACTION_TOOLS.join('|')})\\b`, 'g')

/** Der Werkzeugname am Server `minimap`, etwa `interactions_create`. */
export const newToolName = (tool: InteractionTool): string => toolNameOf(OPERATION_OF_TOOL[tool])

/**
 * Ein Text über die Werkzeuge in den Worten des Servers `minimap`: Werkzeugnamen, der Grund
 * `invalid-input` und die Form eines Fehlers in der Hülle. Der Skill `minimap-interactions` behält seinen Namen (Q49).
 */
export const inOperationWords = (text: string): string =>
  text
    .replace(OLD_TOOLS, (name) => (isInteractionTool(name) ? newToolName(name) : name))
    .replaceAll('invalid_input', 'invalid-input')
    .replaceAll('{reason,path,rule?,docs?}', '{reason,detail:{path,rule?,docs?}}')
    .replaceAll('Errors carry reason, path, rule and docs', 'Errors carry reason and detail {path, rule, docs}')

/** Dasselbe für jeden Text eines Werts; nur für Texte von Minimap selbst, nie für Inhalte des Nutzers. */
export function valueInOperationWords(value: unknown): unknown {
  if (typeof value === 'string') return inOperationWords(value)
  if (Array.isArray(value)) return value.map(valueInOperationWords)
  if (!isRecord(value)) return value
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, valueInOperationWords(entry)]))
}
