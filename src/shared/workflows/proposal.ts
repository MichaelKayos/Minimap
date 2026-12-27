/**
 * Werte, die ein Agent zu den Ausgaben seines Auftrags nennt (workflows/63): Der Auftrag bittet am Ende um einen Block,
 * die Oberfläche liest ihn aus dem Verlauf der Session. Das geht mit jedem Anbieter, dessen Verlauf Minimap liest,
 * ohne Hook und ohne Änderung an seiner Konfiguration. Die Werte sind nur ein Vorschlag; in den Lauf gelangt allein,
 * was ein Mensch bestätigt.
 */
import * as v from 'valibot'
import type { HistoryEntry } from '../session'
import { fillPlaceholders, type PromptTextOf } from '../prompts/text-of'
import type { WorkflowNode } from './model'
import { taskSettingsSchema, validFieldValue, type WorkflowField } from './settings'

const MARKER = 'minimap-values'
const fenced = (name: string) => new RegExp('^```' + name + '[ \\t]*\\n([\\s\\S]*?)^```[ \\t]*$', 'gmu')
/** Kleine Modelle schreiben statt des verlangten Namens `json`; das zählt nur, wenn der verlangte Block fehlt. */
const blocks = [fenced(MARKER), fenced('json')]
const values = v.pipe(v.string(), v.parseJson(), v.record(v.string(), v.unknown()))

function outputsOf(node: WorkflowNode): WorkflowField[] {
  if (node.kind !== 'prompt') return []
  const read = v.safeParse(taskSettingsSchema.entries.outputs, node.settings?.['outputs'])
  return read.success ? read.output : []
}

/** Der Auftrag mit der Bitte um seine Ausgaben; ohne Ausgaben unverändert. */
export function withOutputRequest(node: WorkflowNode, prompt: string, text: PromptTextOf) {
  const outputs = outputsOf(node)
  if (!outputs.length) return prompt
  const fields = outputs.map(({ name, type }) => `- ${name} (${type})`).join('\n')
  return prompt + '\n\n' + fillPlaceholders(text('workflow.outputs'), { fields })
}

/** Ein Wert als Text des Eingabefelds, nur mit dem erklärten Typ. JSON darf der Agent auch als Objekt nennen. */
function fieldText({ type }: WorkflowField, value: unknown): string | undefined {
  const given = type === 'json' && typeof value !== 'string' ? JSON.stringify(value) : value
  if (typeof given !== 'string' && typeof given !== 'number' && typeof given !== 'boolean') return undefined
  return validFieldValue(type, given) ? String(given) : undefined
}

/** Der letzte Block nach der letzten Bitte: Ein älterer gehört zu einem früheren Auftrag derselben Session. */
function lastBlock(history: readonly HistoryEntry[]) {
  const asked = history.findLastIndex(
    (entry) => entry.kind === 'message' && entry.role === 'user' && entry.text.includes(MARKER)
  )
  if (asked < 0) return undefined
  const replies = history.slice(asked + 1).flatMap((entry) => {
    return entry.kind === 'message' && entry.role === 'assistant' ? entry.text.replaceAll('\r\n', '\n') : []
  })
  const text = replies.join('\n')
  return blocks.map((block) => Array.from(text.matchAll(block)).at(-1)?.[1]).find((found) => found !== undefined)
}

/** Die vorgeschlagenen Werte je Feld; fehlende, falsch typisierte und nicht erklärte fallen weg. */
export function proposedValues(node: WorkflowNode, history: readonly HistoryEntry[]): Map<string, string> {
  const read = v.safeParse(values, lastBlock(history))
  const found = new Map<string, string>()
  if (!read.success) return found
  for (const field of outputsOf(node)) {
    if (!Object.hasOwn(read.output, field.name)) continue
    const text = fieldText(field, read.output[field.name])
    if (text?.trim()) found.set(field.name, text)
  }
  return found
}
