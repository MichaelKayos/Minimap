/**
 * Bausteine und Ergebnisse des Bereichs Workflow (`workflow.ts`): Spalte, Text mit
 * Grenze, das gelesene Ticket und was die Schreiber über Tickets und Features melden.
 */
import * as v from 'valibot'
import { checkPlan } from '../workflow/check-plan'
import { reportedEvidence } from '../workflow/evidence'
import {
  type CreateResult,
  type FeatureEditResult,
  type SunsetResult,
  type TicketImageFile,
  type TicketWriteResult
} from '../workflow/model'
import { schemaOf } from './define'
import { entry, fileProblemFields, sessionId } from './values'

export const columnId = v.pipe(v.string(), v.maxLength(40))
export const text = (max: number): v.GenericSchema<string> => v.pipe(v.string(), v.maxLength(max))

export const ticket = v.object({
  path: entry,
  feature: v.string(),
  number: v.string(),
  title: v.string(),
  description: v.string(),
  type: v.string(),
  status: v.string(),
  statusText: v.string(),
  stage: v.string(),
  studio: v.exactOptional(v.string()),
  blockedBy: v.array(v.string()),
  criteria: v.array(
    v.object({
      checked: v.boolean(),
      label: v.string(),
      plan: v.optional(checkPlan),
      evidence: v.optional(v.array(reportedEvidence))
    })
  ),
  references: v.array(v.string()),
  sessions: v.array(sessionId),
  archivedFrom: v.string(),
  resolvedFrom: v.string(),
  sunsetFrom: v.string(),
  sections: v.array(v.object({ heading: v.string(), body: v.string() })),
  comments: v.string(),
  markdown: v.string(),
  hash: v.string(),
  /** Der Worktree, aus dem diese Fassung stammt (worktree-management/12). */
  worktree: v.optional(v.string())
})

export const failed = v.object({ kind: v.literal('failed'), ...fileProblemFields })

export const ticketWriteResult = schemaOf<TicketWriteResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), ticket }),
    v.object({ kind: v.literal('changed'), ticket: v.optional(ticket) }),
    v.object({
      kind: v.literal('refused'),
      reason: v.picklist([
        'blocked',
        'criteria',
        'closed',
        'column',
        'triage',
        'outside',
        'unsupported',
        'gone',
        'limit',
        'sunset'
      ])
    }),
    failed
  ])
)

export const createResult = schemaOf<CreateResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('created'), path: v.string(), ticket: v.optional(v.string()) }),
    v.object({ kind: v.literal('exists'), path: v.string() }),
    v.object({ kind: v.literal('invalid'), reason: v.picklist(['name', 'reserved', 'root', 'sunset', 'image']) }),
    v.object({ kind: v.literal('failed'), ...fileProblemFields, created: v.array(v.string()) })
  ])
)

export const ticketImageFile = schemaOf<TicketImageFile>()(
  v.union([
    v.object({ kind: v.literal('image'), url: v.string() }),
    v.object({ kind: v.picklist(['missing', 'refused', 'tooLarge']) })
  ])
)

export const featureEditResult = schemaOf<FeatureEditResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved') }),
    v.object({ kind: v.literal('changed') }),
    v.object({ kind: v.literal('refused'), reason: v.picklist(['outside', 'gone']) }),
    failed
  ])
)

export const sunsetResult = schemaOf<SunsetResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), tickets: v.number() }),
    v.object({ kind: v.literal('refused'), reason: v.picklist(['outside', 'gone']) }),
    v.object({ kind: v.literal('failed'), ...fileProblemFields, tickets: v.number() })
  ])
)
