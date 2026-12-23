import * as v from 'valibot'
import { triggerOf, waitSchema, type Trigger, type ObservedWait, type DecisionWait } from '../workflows/triggers'
import { unwatchedPath, wakesOf } from '../workflows/trigger-events'
import type { WorkflowDefinition } from '../workflows/model'
import { isRecord } from '../util/as-object'

// Die Modellprüfung kann Felder umordnen. Nur die Reihenfolge von Listen zählt.
function comparable(value: unknown) {
  return JSON.stringify(value, (_key, entry: unknown) =>
    isRecord(entry)
      ? Object.fromEntries(
          Object.keys(entry)
            .sort()
            .map((key) => [key, entry[key]])
        )
      : entry
  )
}

/** Nur fachliche Schlüssel und Änderungen, keine fremden Eingabewerte in der Vorschau. */
export function workflowChanges(before: WorkflowDefinition, after: WorkflowDefinition) {
  const index = (doc: WorkflowDefinition) =>
    new Map([...doc.nodes, ...doc.lanes, ...doc.flows].map((item) => [item.id, comparable(item)]))
  const prior = index(before)
  const next = index(after)
  const changes: { id: string; kind: 'changed' | 'removed' | 'added' }[] = []
  for (const [id, value] of prior) {
    if (!next.has(id)) changes.push({ id, kind: 'removed' })
    else if (next.get(id) !== value) changes.push({ id, kind: 'changed' })
  }
  for (const id of next.keys()) if (!prior.has(id)) changes.push({ id, kind: 'added' })
  if (before.name !== after.name || comparable(before.settings) !== comparable(after.settings))
    changes.unshift({ id: before.id, kind: 'changed' })
  return changes
}

// Das Modell bleibt Eigentümer der IDs. Der Pfad ist Teil des Orts, nie der Anzeigename.
export function workflowObjects(doc: WorkflowDefinition, revision: string) {
  const nodes = new Map(doc.nodes.map((node) => [node.id, node]))
  function location(id: string, parent?: string) {
    const path: string[] = []
    const seen = new Set<string>()
    while (parent && !seen.has(parent)) {
      seen.add(parent)
      path.unshift(parent)
      parent = nodes.get(parent)?.parentId
    }
    const key = JSON.stringify([doc.id, doc.version ?? null, revision, path, id])
    return { key, path, id }
  }
  return [
    ...doc.nodes.map((node) => ({ ...location(node.id, node.parentId), kind: node.kind, name: node.name })),
    ...doc.lanes.map((lane) => ({ ...location(lane.id, lane.parentId), kind: 'lane' as const, name: lane.name })),
    ...doc.flows.map((flow) => ({
      ...location(flow.id, nodes.get(flow.sourceId)?.parentId),
      kind: 'flow' as const,
      name: flow.name ?? [flow.sourceId, flow.targetId].join(' → ')
    }))
  ]
}

// Die zehn Bereiche sind ein Wegweiser zur Implementierung. Nur die beiden
// Zustände hier betreffen den Studio-Zugang, keine Freigabe zur Ausführung.
export const workflowAreas = [
  { id: 'library', source: 'main/workflows/library.ts' },
  { id: 'editor', source: 'shared/workflows/edit.ts' },
  { id: 'assistant', source: 'shared/workflows/assistant.ts' },
  { id: 'publication', source: 'shared/workflows/validation.ts' },
  { id: 'skills', source: 'shared/workflows/skill/check.ts' },
  { id: 'events', source: 'shared/workflows/triggers.ts' },
  { id: 'actors', source: 'shared/workflows/effects.ts' },
  { id: 'routing', source: 'shared/workflows/engine/routing.ts' },
  { id: 'journal', source: 'shared/workflows/journal.ts' },
  { id: 'exchange', source: 'shared/workflows/portable.ts' }
] as const

/** Nur die Namen der Weckereignisse. Pfade, Filterwerte und Beteiligte bleiben im Workflow. */
function preview(source: Trigger | ObservedWait | DecisionWait | undefined, environment: string) {
  if (!source) return { kind: 'invalid' as const }
  if (source.kind === 'decision') return { kind: 'decision' as const }
  if (unwatchedPath(source)) return { kind: 'unwatchedPath' as const }
  if (source.kind === 'schedule' || source.kind === 'timer')
    return {
      kind: source.kind,
      minutes: source.minutes,
      missed: source.kind === 'schedule' ? source.missed : undefined
    }
  const names = new Set(wakesOf(source, environment).map((wake) => wake.name))
  if (source.kind === 'event' && !names.size) return { kind: 'invalid' as const }
  return { kind: source.kind, events: [...names] }
}

/** Rein lesender Bezug zum selben Knoten wie im Diagramm. Die Aktivierung besitzt allein der Laufmonitor. */
export function workflowSignals(doc: WorkflowDefinition, environment: string) {
  const start = doc.nodes.find((node) => node.kind === 'start' && !node.parentId)
  const links = []
  if (start) links.push({ id: start.id, role: 'start' as const, source: preview(triggerOf(doc), environment) })
  for (const node of doc.nodes) {
    if (node.kind !== 'human' || node.settings?.['wait'] === undefined) continue
    const wait = v.safeParse(waitSchema, node.settings['wait'])
    links.push({
      id: node.id,
      role: 'wait' as const,
      source: preview(wait.success ? wait.output : undefined, environment)
    })
  }
  return links
}
