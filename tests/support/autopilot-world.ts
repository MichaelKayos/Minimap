/**
 * Ein Projekt für die Tests der Autopiloten (workflows/76): die echte Bibliothek über Dateien im Speicher und
 * Aktivierungen, die nur mit genau den Rechten des Plans gelingen. `refuse` lässt einen Schritt scheitern.
 */
import { memoryFiles } from '@tests/fakes/memory-files'
import { createWorkflowLibrary } from '@src/main/workflows'
import { buildPlan } from '@src/main/workflows/policy/plan'
import { absolutePath } from '@src/shared/brands'
import type { MinimapApi } from '@src/shared/contract'
import type { RunReason, TriggerStatus } from '@src/shared/contract/workflow-runs'
import type { WorkflowDocument } from '@src/shared/contract/workflows'
import { targets } from '@src/shared/provider-settings'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { promptAgent } from '@src/shared/workflows/prompt-agent'

export const environment = absolutePath('/projekt')
/** Was die Oberfläche beim Einschalten schickt, vor der Prüfung im Vertrag. */
export type ActivateInput = Parameters<MinimapApi['workflowRuns']['activate']>[0]
const box = { y: 0, width: 40, height: 40 }

/** Start, ein Schritt für einen Menschen, Ende; `more` ersetzt den Schritt. */
export function workflow(name: string, start: Record<string, unknown> = {}, more?: Partial<WorkflowNode>) {
  const nodes = [
    { ...box, x: 0, id: 'start', kind: 'start', settings: start },
    { ...box, x: 100, id: 'step', kind: 'human', settings: { completion: 'confirmation' }, ...more },
    { ...box, x: 200, id: 'end', kind: 'end' }
  ] as WorkflowDefinition['nodes']
  return {
    id: name.toLowerCase(),
    name,
    nodes,
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'step' },
      { id: 'two', sourceId: 'step', targetId: 'end' }
    ]
  } satisfies WorkflowDefinition
}

export function done<T extends object>(result: T): Exclude<T, { reason: unknown }> {
  if ('reason' in result) throw new Error(JSON.stringify(result))
  return result as Exclude<T, { reason: unknown }>
}

export function autopilotWorld() {
  const library = createWorkflowLibrary(memoryFiles({}), environment)
  const state = {
    entries: [] as TriggerStatus['entries'],
    fingerprint: 'f',
    refuse: {} as { activate?: RunReason; publish?: boolean; deactivate?: RunReason }
  }
  const plan = async ({ id, version }: { id: string; version: string }) => {
    const doc = await library.version({ id, version })
    if ('reason' in doc) return { reason: 'changed' as const }
    return buildPlan(environment, doc.definition, doc.file, ({ definition, node, effect }) => {
      // Wie im Hauptprozess: Ein Auftrag mit neuer Session nennt seinen Anbieter.
      const starts = effect.right === 'prompt' && effect.target === 'new'
      const provider = starts ? (promptAgent(definition, node)?.provider ?? targets.background) : undefined
      return { allowed: true, level: 'full', connected: true, fingerprint: state.fingerprint, provider }
    })
  }
  const ports = {
    workflows: {
      ...library,
      async publish(input: Parameters<typeof library.publish>[0]) {
        return state.refuse.publish ? { entry: input.file, reason: 'binding' as const } : library.publish(input)
      }
    },
    workflowRuns: {
      preview: plan,
      async activate(input: ActivateInput) {
        if (state.refuse.activate) return { reason: state.refuse.activate }
        const live = await plan(input.plan)
        if ('reason' in live) return live
        if (live.plan.permissions.some(({ key }) => !input.keys.includes(key))) return { reason: 'denied' as const }
        const { id, version, file } = input.plan
        const { parallel = 1, startsPerDay, existing } = input
        const options = { ...(startsPerDay && { startsPerDay }), ...(existing && { existing: true as const }) }
        state.entries = [
          ...state.entries.filter((row) => row.id !== id),
          { id, version, file, status: 'active', parallel, ...options, queued: 0, next: 0, missed: 0 }
        ]
        return { ok: true as const }
      },
      async deactivate({ file }: { file: string }) {
        if (state.refuse.deactivate) return { reason: state.refuse.deactivate }
        state.entries = state.entries.filter((row) => row.file !== file)
        return { ok: true as const }
      }
    }
  }
  async function publish(definition: WorkflowDefinition, version = '1'): Promise<WorkflowDocument> {
    const draft = done(await library.create({ file: definition.name + '.bpmn', definition }))
    return done(await library.publish({ file: draft.file, revision: draft.revision, version }))
  }
  const items = async () => done(await library.list()).items
  return { library, state, ports, publish, items }
}
