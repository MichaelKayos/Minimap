/**
 * Kurztyp `component` (agent-driven-interactions/60; E12, komponenten.md „Mit neuen Daten verwenden“): eine mit
 * define_component gespeicherte Definition (Ticket 59), verwendet über ID und genaue Version mit einem neuen
 * Gegenstand. Minimap rendert sie ohne Zusatzcode als flachen Compose-Baum im App-Rahmen (Q89): text als einzeiliges,
 * notes als mehrzeiliges Textfeld, number als Zahl (`compose-number.ts`), choice als Auswahl, many als
 * Mehrfachauswahl, jeweils mit der Beschriftung der Definition.
 *
 * Der Agent sendet nur `{type, componentId, version, inputs: {subject}}`. Die Schicht vor dem Controller
 * (`main/interaction-mcp/component-uses.ts`) sucht die Definition im Bereich der Verbindung und legt sie als
 * `definition` in den gespeicherten Inhalt: So zeigt jede Verwendung genau die Fassung, mit der sie angelegt wurde,
 * auch nachdem eine neue Version gespeichert ist, und der Rahmen braucht keinen Zugriff auf die Bibliothek. Ein
 * Agent kann `definition` selbst nicht mitschicken (dort `unknown_field`).
 *
 * Die Antwort ist `{componentId, version, values}`: in `values` genau die Felder der Definition, deren Wert der Nutzer
 * gesetzt hat, Text getrimmt, Zahlen endlich (auch `0`), Auswahl als Options-ID. Ein leeres optionales Feld entfällt;
 * ein fehlendes Pflichtfeld sperrt das Senden. Entwürfe, fremde Werte und Rechte verlassen den Host nie.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import {
  componentDefinitionSchema,
  componentPartId,
  readDefinition,
  type ComponentDefinition,
  type ComponentField
} from '../components/definition'
import { counterSchema, filledText } from '../ids'
import { breach, type Refusal } from '../reasons'
import { numberOfText } from './compose-number'
import { answerPathProblem, leavesOf, valueFits, type ComposeLeaf, type ComposeNode } from './compose-tree'
import type { ComposeValues } from './compose-tree'
import type { QuickType } from './quick-type'

/** So lang ist ein Gegenstand höchstens (wie in `quick.mjs component`). */
const SUBJECT_MAX = 2_000

/** Was der Agent sendet: Komponente, Version und der Gegenstand dieser Verwendung. */
export const componentUseEntries = {
  type: v.literal('component'),
  componentId: componentPartId,
  version: counterSchema,
  inputs: v.strictObject({ subject: filledText(SUBJECT_MAX) })
}

/** Der gespeicherte Inhalt: der Aufruf des Agenten und die Definition, die der Host dazu fand. */
const componentContent = v.strictObject({ ...componentUseEntries, definition: componentDefinitionSchema })

type ComponentContent = v.InferOutput<typeof componentContent>

/** Was der Rahmen über dem Baum zeigt: welche Komponente in welcher Version, wie der Vertrag des Rahmens sie liest. */
export const componentFrameSchema = v.object({
  componentId: componentPartId,
  version: counterSchema,
  title: filledText(200)
})

export type ComponentFrame = v.InferOutput<typeof componentFrameSchema>

/** Ein Feld der Definition als Blatt des Baums; die Beschriftung bleibt die des Agenten. */
function leafOfField(field: ComponentField): ComposeLeaf {
  const optional = field.optional ? { optional: true } : {}
  const base = { id: field.id, label: field.label, ...optional }
  if ('options' in field) {
    const options = field.options.map(({ id, label }) => ({ id, label }))
    return field.kind === 'choice' ? { kind: 'choice', ...base, options } : { kind: 'many', ...base, options }
  }
  if (field.kind === 'text') return { kind: 'text', ...base, singleLine: true }
  return field.kind === 'notes' ? { kind: 'text', ...base } : { kind: 'number', ...base }
}

/** Die Blätter einer Definition in ihrer Reihenfolge. */
export const componentLeaves = (definition: ComponentDefinition): ComposeLeaf[] => definition.fields.map(leafOfField)

/** Ob ein Wert nichts trägt: leerer Text, leere Mehrfachauswahl. */
const isEmpty = (value: unknown): boolean =>
  (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0)

/** Der Wert der Antwort zu einem Entwurfswert: Text getrimmt, Zahl gelesen; `empty` ohne Wert, `undefined` falsch. */
function answerValueOf(leaf: ComposeLeaf, raw: unknown): unknown {
  if (raw === undefined) return 'empty'
  if (leaf.kind === 'number') return typeof raw === 'string' ? numberOfText(raw) : raw
  if (isEmpty(raw)) return 'empty'
  return typeof raw === 'string' ? raw.trim() : raw
}

/**
 * Die Werte der Antwort zu einem Entwurf (dieselbe Rechnung in Host, Rahmen und Vorschau): je Blatt mit Wert der
 * Wert, leere optionale entfallen; `undefined`, solange ein Pflichtfeld fehlt oder ein Wert nicht passt. Werte zu
 * anderen IDs im Entwurf bleiben liegen und gehen nie mit.
 */
export function componentValuesOf(nodes: readonly ComposeNode[], values: unknown): Record<string, unknown> | undefined {
  const given = isRecord(values) ? values : {}
  const answer: Record<string, unknown> = {}
  for (const leaf of leavesOf(nodes)) {
    const value = answerValueOf(leaf, Object.hasOwn(given, leaf.id) ? given[leaf.id] : undefined)
    if (value === 'empty') {
      if (leaf.optional) continue
      return undefined
    }
    if (value === undefined || !valueFits(leaf, value)) return undefined
    answer[leaf.id] = value
  }
  return answer
}

/** Was eine Antwort an den Werten falsch macht: Pfad und Regel, auch ein leerer Wert, der hätte entfallen müssen. */
function valuesProblem(nodes: readonly ComposeNode[], values: Readonly<Record<string, unknown>>, base: string) {
  const problem = answerPathProblem(nodes, values, base)
  if (problem) return breach(problem.path, problem.rule)
  const empty = Object.keys(values).find((key) => isEmpty(values[key]))
  return empty === undefined ? undefined : breach(`${base}/${empty}`, 'invalid_value')
}

/** Ob die Antwort zur Verwendung passt: genau `componentId`, `version` und `values` dieser Komponente. */
function answerProblem(
  content: ComponentContent,
  payload: Readonly<Record<string, unknown>>,
  base: string
): Refusal<'invalid_input'> | undefined {
  const extra = Object.keys(payload).find((key) => !['componentId', 'version', 'values'].includes(key))
  if (extra !== undefined) return breach(`${base}/${extra}`, 'unknown_field')
  for (const key of ['componentId', 'version', 'values'])
    if (!Object.hasOwn(payload, key)) return breach(`${base}/${key}`, 'required')
  if (payload['componentId'] !== content.componentId) return breach(`${base}/componentId`, 'invalid_value')
  if (payload['version'] !== content.version) return breach(`${base}/version`, 'invalid_value')
  const values = payload['values']
  if (!isRecord(values)) return breach(`${base}/values`, 'wrong_type')
  return valuesProblem(componentLeaves(content.definition), values, `${base}/values`)
}

/** Die Werte einer gesendeten Antwort als Entwurf: Zahlen als Text, wie das Feld sie zeigt. */
function draftValuesOf(content: ComponentContent, payload: Readonly<Record<string, unknown>>) {
  const values = payload['values']
  if (!isRecord(values)) return undefined
  const draft: ComposeValues = {}
  for (const leaf of componentLeaves(content.definition)) {
    const value = values[leaf.id]
    if (typeof value === 'number') draft[leaf.id] = String(value)
    else if (typeof value === 'string' || Array.isArray(value)) draft[leaf.id] = value.slice()
  }
  return draft
}

export const componentType: QuickType<'component', ComponentContent> = {
  type: 'component',
  content: componentContent,
  sent: v.strictObject(componentUseEntries),
  rules(content) {
    // Die Definition kommt vom Host; sie muss trotzdem dieselbe Prüfung bestehen und zur Verwendung passen.
    const read = readDefinition(content.definition, '/content/definition')
    if ('reason' in read) return read
    if (content.definition.id !== content.componentId) return breach('/content/definition/id', 'invalid_value')
    if (content.definition.version !== content.version) return breach('/content/definition/version', 'invalid_value')
    return undefined
  },
  title: (content) => content.inputs.subject.trim().slice(0, 200),
  checkAnswer: answerProblem,
  fitsSchema: () => false,
  frame(content) {
    return {
      question: { id: 'values', text: content.inputs.subject, options: [] },
      compose: componentLeaves(content.definition),
      component: { componentId: content.componentId, version: content.version, title: content.definition.title }
    }
  },
  answer(content, selection) {
    if (!isRecord(selection)) return undefined
    const values = componentValuesOf(componentLeaves(content.definition), selection['values'])
    return values && { componentId: content.componentId, version: content.version, values }
  },
  valuesOf: draftValuesOf
}

/** Die Nutzlast zu einem Entwurf, wie sie gesendet würde; `undefined`, solange er nicht reicht. */
export function componentPayloadOf(
  frame: ComponentFrame,
  nodes: readonly ComposeNode[],
  values: unknown
): Record<string, unknown> | undefined {
  const answer = componentValuesOf(nodes, values)
  return answer && { componentId: frame.componentId, version: frame.version, values: answer }
}
