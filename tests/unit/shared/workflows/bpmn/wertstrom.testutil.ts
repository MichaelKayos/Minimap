// Spielt den Wertstrom samt Teilworkflows mit der echten Ablaufsteuerung durch. Antworten kommen aus einem Drehbuch;
// Teilläufe geben ihre Werte so zurück wie src/main/workflows/monitor/children.ts.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readBpmn } from '@src/shared/workflows/bpmn'
import { startWorkflow, type EngineState, type EngineValues } from '@src/shared/workflows/engine'
import { serviceInputs } from '@src/shared/workflows/service'
import { validFieldValue, type WorkflowField } from '@src/shared/workflows/settings'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { next, ok, ref } from '../engine/graph.testutil'

export const MAIN = 'wertstrom'
export const PHASES = ['discovery', 'loesung', 'verfeinerung', 'lieferung', 'release', 'wirkung', 'hotfix']
export const FILES = [MAIN, ...PHASES.map((p) => `${MAIN}-${p}`)]

const known = new Map<string, WorkflowDefinition>()
export function definition(id: string): WorkflowDefinition {
  const cached = known.get(id)
  if (cached) return cached
  const read = readBpmn(readFileSync(join(process.cwd(), '.minimap', 'workflows', `${id}.bpmn`), 'utf8'))
  if ('reason' in read) throw new Error(`${id}: ${read.reason}`)
  known.set(id, read.definition)
  return read.definition
}

interface Field {
  name: string
  type: string
  required?: boolean
}
export function outputsOf(node: WorkflowNode): Field[] {
  const list = node.settings?.['outputs']
  return Array.isArray(list) ? (list as Field[]) : []
}

/** Je Schritt die Antworten der Reihe nach, die letzte gilt weiter. Schlüssel: `<Workflow>/<Knoten>` ohne Vorsilbe. */
export type Script = Record<string, EngineValues[]>

const samples: Record<string, EngineValues[string]> = {
  string: 'geprüft',
  boolean: true,
  file: '.scratch/demo/specs/x.md'
}

function answer(script: Script, seen: Map<string, number>, key: string, node: WorkflowNode): EngineValues {
  const turn = seen.get(key) ?? 0
  seen.set(key, turn + 1)
  const given = script[key]?.[Math.min(turn, script[key].length - 1)] ?? {}
  const names = outputsOf(node).map((o) => o.name)
  const unknown = Object.keys(given).find((name) => !names.includes(name))
  if (unknown) throw new Error(`Drehbuch nennt ein unbekanntes Feld: ${key}.${unknown}`)
  const values: EngineValues = {}
  for (const field of outputsOf(node)) values[field.name] = given[field.name] ?? samples[field.type] ?? ''
  return values
}

function returned(state: EngineState): EngineValues {
  const outputs: EngineValues = {}
  for (const [key, value] of Object.entries(state.values)) {
    const [node = '', field = ''] = key.split('.')
    if (!state.completed.includes(node)) continue
    if (Object.hasOwn(outputs, field)) throw new Error(`Rückgabe mehrdeutig: ${field}`)
    outputs[field] = value
  }
  return outputs
}

/** So streng wie `inputs` in src/main/workflows/monitor/inputs.ts, das diese Zone nicht kennen darf. */
function checkInputs(def: WorkflowDefinition, values: EngineValues): void {
  const list = def.settings?.['startFields']
  const fields = Array.isArray(list) ? (list as WorkflowField[]) : []
  const wrong = fields.filter((f) => !validFieldValue(f.type, values[`start.${f.name}`])).map((f) => f.name)
  const names = fields.map((f) => `start.${f.name}`)
  const unknown = Object.keys(values).filter((key) => !names.includes(key))
  if (wrong.length || unknown.length)
    throw new Error(`Eingaben passen nicht: ${def.id} ${[...wrong, ...unknown].join(', ')}`)
}

export interface Play {
  /** Alle erledigten Schritte in Reihenfolge, Teilworkflows eingerückt als `<phase>/<knoten>`. */
  steps: string[]
  status: string
  values: EngineValues
}

export function play(id: string, start: EngineValues, script: Script, limit = 200): Play {
  for (const key of Object.keys(script)) {
    const [phase = '', step] = key.split('/')
    const def = definition(step ? `${MAIN}-${phase}` : MAIN)
    if (!def.nodes.some((n) => n.id === (step ?? phase)))
      throw new Error(`Drehbuch nennt einen unbekannten Schritt: ${key}`)
  }
  const steps: string[] = []
  const seen = new Map<string, number>()
  function run(workflow: string, values: EngineValues): EngineState {
    const def = definition(workflow)
    const scope = workflow === MAIN ? '' : `${workflow.slice(MAIN.length + 1)}/`
    checkInputs(def, values)
    let state = ok(startWorkflow(def, workflow, values)).state
    while (state.status === 'running' && state.pending.length) {
      const node = def.nodes.find((n) => n.id === state.pending[0]?.nodeId)
      if (!node || steps.length >= limit) throw new Error(`Kein Ende: ${steps.slice(-12).join(', ')}`)
      steps.push(scope + node.id)
      state = next(def, state, { kind: 'complete', ...ref(state), outputs: result(node, scope, state) }).state
    }
    return state
  }
  function result(node: WorkflowNode, scope: string, state: EngineState): EngineValues {
    if (node.kind !== 'call') return answer(script, seen, scope + node.id, node)
    const inputs = serviceInputs(node, state.values)
    if (!inputs || !node.calledWorkflowId) throw new Error(`Aufruf ohne Eingaben: ${node.id}`)
    const child = run(
      node.calledWorkflowId,
      Object.fromEntries(Object.entries(inputs).map(([key, value]) => [`start.${key}`, value]))
    )
    if (child.status !== 'completed') throw new Error(`Teillauf ${node.id}: ${child.status}`)
    return returned(child)
  }
  const state = run(id, start)
  return { steps, status: state.status, values: state.values }
}
