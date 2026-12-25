import { absolutePathSchema, eventIdSchema } from '../../shared/brands'
import { dailyStarts, parallelRuns, PAUSE_REASONS } from '../../shared/contract/workflow-runs'
import * as v from 'valibot'
import { confirmationSchema } from '../../shared/workflows/confirmation'
import { usageSchema } from '../../shared/workflows/effects'
import { triggerSchema } from '../../shared/workflows/triggers'
import { workflowRunSchema } from '../../shared/workflows/journal'
import { pullOriginSchema } from '../../shared/workflows/pull-origin'
import type { AtomicStore } from './atomic-store'
import { renameStored } from '../../shared/util/rename-stored'

const text = v.pipe(v.string(), v.nonEmpty())
/** Eine Freigabe in ihrer gespeicherten Form: `file` ist das Ziel der Bestätigung, `keys` sind ihre Rechte. */
const grant = v.strictObject({
  file: confirmationSchema.entries.target,
  keys: v.unwrap(confirmationSchema.entries.rights),
  testRun: v.optional(text),
  expiresAt: confirmationSchema.entries.expiresAt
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
/** Ein Vorkommnis, das noch keinen Lauf gestartet hat (workflows/74), mit den Werten für ihn, nie mit der Nutzlast. */
const deferred = v.strictObject({
  key: text,
  lineage: v.array(text),
  /** Seit wann es wartet, in Millisekunden seit 1970 (workflows/86); fehlt es, wartet es schon länger als alle mit. */
  at: v.optional(count),
  values: v.record(text, v.union([v.string(), v.boolean(), v.number()])),
  pull: v.optional(pullOriginSchema),
  /** Der Pull Request ist gemergt, und der Anspruch auf ihn ist geprüft. */
  closed: v.optional(v.literal(true)),
  /** Es kam, während nur die Fastlane starten durfte (workflows/88): Dafür setzt die Aktivierung nie aus. */
  held: v.optional(v.literal(true)),
  /** Ein zugesagter Nachholtermin: Der nächste Termin ersetzt ihn nicht. */
  promised: v.optional(v.literal(true))
})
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
  /** So viele ihrer Läufe arbeiten höchstens zugleich (workflows/74); ohne Angabe einer. */
  parallel: v.optional(parallelRuns),
  /** So oft startet sie durch Pull Requests in 24 Stunden (workflows/86); ohne Angabe `STARTS_PER_DAY`. */
  startsPerDay: v.optional(dailyStarts),
  /** Die schon passenden Pull Requests fehlen noch im Stapel; sind sie darin, fällt es weg (workflows/86). */
  existing: v.optional(v.literal(true)),
  deferred: v.optional(v.array(deferred)),
  /**
   * Beim Einschalten stand da, dass Agentenschritte ohne Rückfrage starten (workflows/74, Entscheidung 12). Älteren
   * Aktivierungen fehlt es: Mit einem Agentenschritt setzen sie mit `rights` aus, bis ein Mensch neu einschaltet.
   */
  unattended: v.optional(v.literal(true)),
  /** Seit wann sie eingeschaltet ist, in Millisekunden seit 1970: Frühere Läufe zählen nicht für `loop`. */
  since: v.optional(count),
  /** Warum eine Aktivierung ausgesetzt ist, wenn nicht wegen Fassung oder Rechten. */
  reason: v.optional(v.picklist(PAUSE_REASONS))
})
export const activations = v.strictObject({
  actor: v.pipe(text, v.regex(/^human:[a-f0-9-]{36}$/)),
  entries: v.array(activation)
})

export const checkout = v.object({
  path: absolutePathSchema,
  branch: v.pipe(v.string(), v.nonEmpty()),
  /** Diesen Worktree eines Pull Requests legte Minimap für einen Lauf an (workflows/74); nur ihn spult es vor. */
  made: v.optional(v.literal(true))
})
export type Checkout = v.InferOutput<typeof checkout>
export const workspaceSlots = v.optional(v.object({ slots: v.record(v.string(), v.nullable(checkout)) }), { slots: {} })

/** Freigaben von vor cli-aufrufe/28 nennen die Stufe `workspace` noch `edit` (Q10); sie bleiben lesbar. */
export const journal = v.pipe(
  v.unknown(),
  v.transform((value) => renameStored(value, 'level', 'edit', 'workspace')),
  v.strictObject({ runs: v.array(v.strictObject({ environment: v.string(), run: workflowRunSchema })) })
)

/** Die Zeilen prüft erst `workflows/proposals/storage.ts`: Eine unlesbare fehlt dann, statt die Datei zu sperren. */
export const proposals = v.strictObject({ entries: v.array(v.unknown()) })

export interface WorkflowProfile {
  runs: AtomicStore<v.InferOutput<typeof journal>>
  policy: AtomicStore<v.InferOutput<typeof policies>>
  triggers: AtomicStore<v.InferOutput<typeof activations>>
  workspaces: AtomicStore<v.InferOutput<typeof workspaceSlots>>
  proposals: AtomicStore<v.InferOutput<typeof proposals>>
}
