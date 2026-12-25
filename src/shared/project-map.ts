import * as v from 'valibot'
import { PRIORITIES } from './workflow/plan-trace'

export const STAGES = ['idea', 'feature', 'ticket', 'session', 'worktree', 'pr'] as const
export type Stage = (typeof STAGES)[number]
const text = v.string()
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const base = { id: text, title: text, path: v.optional(text), studio: v.optional(text) }
const idea = v.object({ ...base, stage: v.literal('idea'), status: v.picklist(['open', 'pursued', 'done', 'dropped']) })
const feature = v.object({ ...base, stage: v.literal('feature'), ideas: v.array(text), epic: v.optional(text) })
const ticket = v.object({
  ...base,
  stage: v.literal('ticket'),
  feature: text,
  number: text,
  column: text,
  label: v.optional(text)
})
const session = v.object({
  ...base,
  stage: v.literal('session'),
  ticket: text,
  provider: text,
  status: v.picklist(['needs-you', 'free', 'running', 'ended']),
  from: v.optional(v.object({ session: text, how: v.picklist(['fork', 'started', 'successor']) })),
  automatic: v.optional(v.boolean()),
  agent: v.optional(text),
  subagents: v.optional(count)
})
const worktree = v.object({
  ...base,
  stage: v.literal('worktree'),
  session: text,
  state: v.picklist(['clean', 'dirty', 'ahead', 'merged', 'missing', 'unknown']),
  ahead: v.optional(count)
})
const pr = v.object({
  ...base,
  stage: v.literal('pr'),
  worktree: text,
  number: count,
  state: v.picklist(['open', 'ci-red', 'ci-green', 'merged', 'closed']),
  asOf: text,
  stale: v.optional(v.boolean())
})
const node = v.variant('stage', [idea, feature, ticket, session, worktree, pr])
export const mapDataSchema = v.object({
  nodes: v.array(node),
  folded: v.record(text, count),
  dropped: v.optional(count),
  edges: v.optional(v.array(v.object({ from: text, to: text, source: text })))
})
const gate = v.object({ id: text, verdict: text, evidenced: v.boolean() })
/** Ein Plan mit Kennungen, wie ihn die Details eines Features zeigen (projektkarte/09). Pfade relativ zur Umgebung. */
const featurePlan = v.object({
  path: text,
  title: text,
  requirements: v.array(
    v.object({
      id: text,
      text,
      priority: v.optional(v.picklist(PRIORITIES)),
      sourced: v.boolean(),
      dropped: v.boolean(),
      tickets: v.array(v.object({ path: text, number: text, title: text, criteria: count, proven: count }))
    })
  ),
  gates: v.array(gate),
  /** Die Zeile G11: das Urteil über die Wirkung. */
  outcome: v.optional(gate)
})
export const featurePlansSchema = v.object({ plans: v.array(featurePlan) })
export type FeaturePlan = v.InferOutput<typeof featurePlan>
export type RequirementRow = FeaturePlan['requirements'][number]
export type GateRow = v.InferOutput<typeof gate>
export type MapData = v.InferOutput<typeof mapDataSchema>
export type MapNode = v.InferOutput<typeof node>
export type IdeaNode = v.InferOutput<typeof idea>
export type FeatureNode = v.InferOutput<typeof feature>
export type TicketNode = v.InferOutput<typeof ticket>
export type SessionNode = v.InferOutput<typeof session>
export type WorktreeNode = v.InferOutput<typeof worktree>
export type PrNode = v.InferOutput<typeof pr>
export type IdeaStatus = IdeaNode['status']
export type MapSessionStatus = SessionNode['status']
export type PrState = PrNode['state']
