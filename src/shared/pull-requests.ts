import * as v from 'valibot'
import type { Refused } from './file-problem'
import { prDependencySchema } from './pr-dependencies'
import { prCheckSchema } from './pr-checks'
import { prDiscussionSchema, prRemoteSchema } from './pr-remote'

export const prStages = ['ideation', 'design', 'refinement', 'in-development', 'in-review'] as const

export const prReasons = [
  'unavailable',
  'conflict',
  'missing',
  'invalid',
  'busy',
  'offline',
  'dirty',
  'blocked',
  'unapproved',
  'stale',
  'forbidden',
  'unsupported'
] as const
export type PrReason = (typeof prReasons)[number]
export type PrResult<T> = { value: T } | Refused<PrReason>

const githubSchema = v.object({
  number: v.number(),
  url: v.string(),
  draft: v.boolean(),
  head: v.string(),
  labels: v.array(v.string()),
  author: v.string(),
  repository: v.string()
})
export type PrGithub = v.InferOutput<typeof githubSchema>
const evidence = {
  base: v.exactOptional(v.string()),
  excerpt: v.exactOptional(v.pipe(v.string(), v.maxLength(4000))),
  verdict: v.exactOptional(v.picklist(['accept', 'question', 'correction', 'followUp', 'skip']))
}
const noteSchema = v.object({
  ...evidence,
  text: v.string(),
  head: v.string(),
  createdAt: v.number(),
  resolved: v.boolean(),
  replies: v.exactOptional(v.array(v.object({ text: v.string(), at: v.number() })))
})

const optionalText = v.nullable(v.string())
export const pullRequestSchema = v.object({
  id: v.string(),
  title: v.string(),
  description: v.string(),
  stage: v.nullable(v.picklist(prStages)),
  assignees: v.optional(v.array(v.string()), []),
  branch: optionalText,
  base: optionalText,
  worktree: optionalText,
  contextId: optionalText,
  github: v.nullable(githubSchema),
  merged: v.boolean(),
  closed: v.boolean(),
  blockers: v.array(v.string()),
  tickets: v.array(v.string()),
  scheduledTickets: v.exactOptional(v.array(v.string())),
  favorite: v.boolean(),
  notes: v.array(noteSchema),
  sessions: v.exactOptional(v.array(v.string())),
  contributors: v.exactOptional(v.array(v.string())),
  approval: optionalText,
  approvedAt: v.exactOptional(v.nullable(v.number())),
  assignments: v.exactOptional(v.array(v.object({ from: optionalText, to: optionalText, at: v.number() }))),
  local: v.boolean()
})
export type PullRequest = v.InferOutput<typeof pullRequestSchema>
export const personalTargetSchema = v.object({
  pr: pullRequestSchema,
  username: v.string(),
  sync: v.picklist(['current', 'advanced', 'ahead', 'diverged', 'dirty', 'busy'])
})
export type PersonalTarget = v.InferOutput<typeof personalTargetSchema>
export const prSnapshotSchema = v.object({
  items: v.array(pullRequestSchema),
  favoriteOrder: v.exactOptional(v.array(v.string())),
  revision: v.number(),
  syncedAt: v.nullable(v.number()),
  invalid: v.number(),
  login: optionalText
})
export type PrSnapshot = v.InferOutput<typeof prSnapshotSchema>
export const prInspectionSchema = v.object({
  head: v.string(),
  base: v.string(),
  diff: v.string(),
  dirty: v.boolean(),
  integrated: v.exactOptional(v.boolean()),
  login: v.exactOptional(v.string()),
  checksPassed: v.exactOptional(v.boolean()),
  commits: v.array(v.string()),
  checks: v.array(v.string()),
  workflows: v.exactOptional(v.array(prCheckSchema)),
  discussion: v.exactOptional(prDiscussionSchema),
  comments: v.array(v.string()),
  repository: v.exactOptional(v.string())
})
export type PrInspection = v.InferOutput<typeof prInspectionSchema>

const short = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))
const text = v.pipe(v.string(), v.maxLength(100000))
const tickets = v.pipe(v.array(short), v.maxLength(2000))
const fields = {
  title: short,
  description: text,
  tickets,
  copyPackageTickets: v.exactOptional(v.pipe(v.array(short), v.maxLength(100)))
}
export const prCreateSchema = v.object({
  contextId: short,
  ...fields,
  base: short,
  branch: short,
  reuse: v.exactOptional(v.boolean())
})
export type PrCreate = v.InferOutput<typeof prCreateSchema>
export const prActionSchema = v.union([
  v.object({ kind: v.literal('schedule'), id: short, tickets }),
  v.object({ kind: v.literal('dependencies'), id: short, request: prDependencySchema }),
  v.object({ kind: v.literal('remote'), id: short, request: prRemoteSchema }),
  v.object({ kind: v.literal('favorite-order'), ids: v.pipe(v.array(short), v.maxLength(50000)) }),
  v.object({ kind: v.literal('rank'), ids: v.pipe(v.array(short), v.maxLength(50000)) }),
  v.object({ kind: v.literal('favorite'), id: short }),
  v.object({ kind: v.literal('link-session'), id: short, session: short }),
  v.object({
    ...evidence,
    kind: v.literal('note'),
    id: short,
    head: v.string(),
    text: v.pipe(text, v.nonEmpty()),
    resolved: v.exactOptional(v.boolean())
  }),
  v.object({
    kind: v.literal('reply'),
    id: short,
    index: v.pipe(v.number(), v.integer(), v.minValue(0)),
    text: v.pipe(text, v.nonEmpty())
  }),
  v.object({ kind: v.literal('resolve'), id: short, index: v.pipe(v.number(), v.integer(), v.minValue(0)) }),
  v.object({ kind: v.literal('integrated'), id: short, head: short, base: short }),
  v.object({ kind: v.literal('approve'), id: short, head: short, base: short }),
  v.object({ kind: v.literal('stage'), id: short, stage: v.picklist(prStages) }),
  v.object({ kind: v.literal('sync') }),
  v.object({
    kind: v.picklist(['push', 'publish', 'merge']),
    id: short,
    head: short,
    base: short,
    repository: v.exactOptional(short),
    login: v.exactOptional(short),
    strategy: v.exactOptional(v.picklist(['squash', 'merge']))
  }),
  v.object({ kind: v.literal('assign'), id: short, contextId: v.nullable(short) }),
  v.object({ kind: v.literal('edit'), id: short, ...fields })
])
export type PrAction = v.InferOutput<typeof prActionSchema>
