import { eventIdSchema } from '../../shared/brands'
import { PAUSE_REASONS } from '../../shared/contract/workflow-runs'
import * as v from 'valibot'
import { usageSchema } from '../../shared/workflows/effects'
import { triggerSchema } from '../../shared/workflows/triggers'
import { workflowRunSchema } from '../../shared/workflows/journal'
import type { AtomicStore } from './atomic-store'
import { renameStored } from '../../shared/util/rename-stored'

const text = v.pipe(v.string(), v.nonEmpty())
const grant = v.strictObject({
  file: text,
  keys: v.array(text),
  testRun: v.optional(text),
  expiresAt: v.optional(v.pipe(v.number(), v.safeInteger()))
})
const entry = v.strictObject({
  runId: text,
  nodeId: text,
  revision: v.pipe(v.number(), v.safeInteger()),
  invocationId: v.pipe(v.number(), v.safeInteger()),
  estimate: v.optional(usageSchema),
  measured: v.optional(usageSchema)
})
const secret = v.strictObject({ name: text, ciphertext: text })
const ledger = v.strictObject({
  environment: text,
  grants: v.array(grant),
  secrets: v.array(secret),
  entries: v.array(entry)
})
export const policies = v.strictObject({ projects: v.array(ledger) })

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const activation = v.strictObject({
  id: text,
  version: text,
  file: text,
  actor: text,
  environment: text,
  keys: v.array(text),
  trigger: triggerSchema,
  nonce: text,
  stamp: v.string(),
  completed: v.array(text),
  next: count,
  missed: count,
  status: v.picklist(['active', 'paused', 'waiting']),
  /**
   * Bis wohin die Aktivierung das Journal der Ereignisse kennt (architecture/129): Beim Öffnen der Umgebung liest sie
   * ab hier nach (`events.since`). Fehlt er (ältere Ablage, noch kein Ereignis), gilt nur der Vergleich mit `stamp`.
   */
  cursor: v.optional(eventIdSchema),
  /** Warum eine Aktivierung ausgesetzt ist, wenn nicht wegen Fassung oder Rechten. */
  reason: v.optional(v.picklist(PAUSE_REASONS))
})
export const activations = v.strictObject({
  actor: v.pipe(text, v.regex(/^human:[a-f0-9-]{36}$/)),
  entries: v.array(activation)
})

const pathSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))
export const checkout = v.object({ path: pathSchema, branch: v.pipe(v.string(), v.nonEmpty()) })
export type Checkout = v.InferOutput<typeof checkout>
export const workspaceSlots = v.optional(v.object({ slots: v.record(v.string(), v.nullable(checkout)) }), { slots: {} })

/** Freigaben von vor cli-aufrufe/28 nennen die Stufe `workspace` noch `edit` (Q10); sie bleiben lesbar. */
export const journal = v.pipe(
  v.unknown(),
  v.transform((value) => renameStored(value, 'level', 'edit', 'workspace')),
  v.strictObject({ runs: v.array(v.strictObject({ environment: v.string(), run: workflowRunSchema })) })
)

export interface WorkflowProfile {
  runs: AtomicStore<v.InferOutput<typeof journal>>
  policy: AtomicStore<v.InferOutput<typeof policies>>
  triggers: AtomicStore<v.InferOutput<typeof activations>>
  workspaces: AtomicStore<v.InferOutput<typeof workspaceSlots>>
}
