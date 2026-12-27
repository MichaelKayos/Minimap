import { waitSchema } from './triggers'
import * as v from 'valibot'
import { capabilityProfileSchema, storedCapabilityProfileSchema, type CapabilityProfile } from '../agent-provider'
import { providerTarget } from '../sessions/provider-target'
import type { WorkflowDefinition, WorkflowNode } from './model'

const text = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.check((value) => value.trim() === value)
)
const serviceRight = v.picklist(['command', 'script', 'file', 'ticket', 'message', 'workflow', 'http', 'git'])
const amount = v.pipe(
  v.number(),
  v.check((value: number) => Number.isFinite(value)),
  v.minValue(0)
)
export const usageSchema = v.strictObject({
  cost: v.optional(amount),
  tokens: v.optional(v.pipe(amount, v.safeInteger()))
})
export type WorkflowUsage = v.InferOutput<typeof usageSchema>
export const secretName = v.pipe(v.string(), v.regex(/^[a-zA-Z][\w.-]{0,99}$/))
const configuration = v.looseObject({
  rights: v.optional(storedCapabilityProfileSchema),
  session: v.optional(v.picklist(['new', 'previous', 'named', 'selected'])),
  sessionName: v.optional(text),
  provider: v.optional(providerTarget),
  action: v.optional(v.looseObject({ kind: serviceRight, target: text })),
  assignee: v.optional(text),
  budget: v.optional(usageSchema),
  secretRefs: v.optional(v.array(secretName), [])
})
type Config = v.InferOutput<typeof configuration>
export type WorkflowRight = v.InferOutput<typeof serviceRight> | 'prompt' | 'human' | 'agent' | 'wait'
export interface TaskEffect {
  right: WorkflowRight
  target: string
  level: CapabilityProfile
  secretRefs: string[]
  budget: WorkflowUsage | undefined
  runBudget: WorkflowUsage | undefined
}

/** Eine lokale Zielangabe darf den geerbten Modus ergänzen. Ein Moduswechsel übernimmt keinen fremden Namen. */
export function sessionTargetName(
  mode: string,
  localName: string | undefined,
  baseMode: string | undefined,
  baseName: string | undefined
) {
  return localName || (mode === baseMode ? baseName : undefined)
}

function promptTarget(local: Config, base: Config) {
  const mode = local.session ?? base.session ?? 'new'
  if (mode === 'new' || mode === 'previous') return mode
  const name = sessionTargetName(mode, local.sessionName, base.session, base.sessionName)
  return name ? mode + ':' + name : undefined
}

/** Bei bestehenden Sessions zählt ausschließlich Vollzugriff direkt an der Aufgabe. */
export function permitsSessionReuse(node: WorkflowNode, effect: TaskEffect) {
  return (
    node.kind === 'prompt' &&
    effect.right === 'prompt' &&
    effect.target !== 'new' &&
    effect.level === 'full' &&
    node.settings?.['rights'] === 'full'
  )
}

/** Das höchste Recht, das die App einem Auftrag gibt; dieselbe Regel für Startplan und Modellprüfung (workflows/67). */
export function promptLevel(node: WorkflowNode, effect: TaskEffect): CapabilityProfile {
  return permitsSessionReuse(node, effect) ? 'full' : 'workspace'
}

/** Eine neue Session bekommt höchstens „workspace“, eine bestehende führt nur ein Auftrag mit „full“ fort. */
export function grantablePrompt(node: WorkflowNode, effect: TaskEffect) {
  return effect.target === 'new' ? effect.level !== 'full' : permitsSessionReuse(node, effect)
}

type Destination = { right: WorkflowRight; target: string | undefined }

function humanDestination(local: Config): Destination | undefined {
  if (local['wait'] === undefined) {
    return { right: 'human', target: !local.assignee || local.assignee === 'human:local' ? 'human:local' : undefined }
  }
  const wait = v.safeParse(waitSchema, local['wait'])
  if (!wait.success || local.assignee) return undefined
  const event = wait.output
  if (event.kind === 'timer') return { right: 'wait', target: String(event.minutes) + ' min' }
  if (event.kind === 'decision') return { right: 'wait', target: 'decision:' + event.interactionId }
  if (event.kind === 'event') return { right: 'wait', target: event.event }
  return { right: 'wait', target: event.kind === 'git' ? 'HEAD' : event.path }
}

function destination(node: WorkflowNode, local: Config, base: Config): Destination | undefined {
  switch (node.kind) {
    case 'start':
    case 'end':
    case 'exclusive':
    case 'parallel':
    case 'subprocess':
      return undefined
    case 'human':
      return humanDestination(local)
    case 'agent':
      return { right: 'agent', target: node.agentId?.match(/^agent:[a-z0-9]+(?:-[a-z0-9]+)*$/)?.[0] }
    case 'prompt':
      return { right: 'prompt', target: promptTarget(local, base) }
    case 'call':
      return {
        right: 'workflow',
        target:
          node.calledWorkflowId && node.calledVersion ? node.calledWorkflowId + '@' + node.calledVersion : undefined
      }
    case 'service':
      return local.action ? { right: local.action.kind, target: local.action.target } : undefined
  }
}

/** Rechte beschreiben nur den Wunsch der Definition. Freigaben gibt es ausschließlich lokal. */
export function taskEffect(definition: WorkflowDefinition, node: WorkflowNode): TaskEffect | { reason: 'target' } {
  const base = v.safeParse(configuration, definition.settings ?? {})
  const local = v.safeParse(configuration, node.settings ?? {})
  if (!base.success || !local.success) return { reason: 'target' }
  const target = destination(node, local.output, base.output)
  if (!target?.target) return { reason: 'target' }
  const { secretRefs, budget } = local.output
  if (secretRefs.length && !['command', 'script', 'http'].includes(target.right)) return { reason: 'target' }
  return {
    right: target.right,
    target: target.target,
    level: local.output.rights ?? base.output.rights ?? 'read-only',
    secretRefs,
    budget,
    runBudget: base.output.budget
  }
}

const permissionSchema = v.object({
  key: text,
  right: v.picklist([...serviceRight.options, 'prompt', 'agent', 'human', 'wait', 'secret', 'connection']),
  target: text,
  /** Der Anbieter, den der Start eines Auftrags nutzt (workflows/82); die Freigabe gilt nur für ihn. */
  provider: v.optional(providerTarget),
  level: capabilityProfileSchema,
  nodeIds: v.array(text),
  selected: v.literal(false)
})
export const effectPlanSchema = v.object({
  id: text,
  version: text,
  file: text,
  permissions: v.array(permissionSchema)
})
export type EffectPlan = v.InferOutput<typeof effectPlanSchema>
