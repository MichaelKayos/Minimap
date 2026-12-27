/** Vertrag für Sandbox-Projekte (ADR 0048). */
import * as v from 'valibot'
import type { SandboxChangesReply } from '../sandbox/changes'
import { SANDBOX_FAILURES, type SandboxReply } from '../sandbox/model'
import { DELETION_REFUSALS, NOTED_REFUSALS } from '../sandbox/deletion'
import { KEEP_GAPS, KEEP_REFUSALS } from '../sandbox/keeping'
import type { OrphanedSandbox, OrphanKeepReply } from '../sandbox/orphan'
import type { SandboxRemoveReply, SandboxWorkReply } from '../sandbox/removal'
import { event, none, nothing, request, schemaOf } from './define'
import { filledPath } from './values'

const reply = schemaOf<SandboxReply>()(
  v.union([v.object({ created: v.literal(true) }), v.object({ reason: v.picklist(SANDBOX_FAILURES) })])
)

const count = v.pipe(v.number(), v.integer(), v.minValue(0))

const changes = schemaOf<SandboxChangesReply>()(
  v.union([
    v.object({ commits: count, stashes: count, files: count, drafts: count, worktrees: count, total: count }),
    v.object({ reason: v.literal('unknown') })
  ])
)

const orphans = schemaOf<OrphanedSandbox[]>()(
  v.array(
    v.object({
      path: v.string(),
      name: v.string(),
      createdAt: v.number(),
      notDeleted: v.optional(v.picklist(NOTED_REFUSALS))
    })
  )
)

const kept = schemaOf<OrphanKeepReply>()(
  v.union([
    v.object({ kept: v.literal(true), path: v.string(), gaps: v.array(v.picklist(KEEP_GAPS)) }),
    v.object({ cancelled: v.literal(true) }),
    v.object({ reason: v.picklist(KEEP_REFUSALS) })
  ])
)

const work = schemaOf<SandboxWorkReply>()(
  v.union([
    v.object({ sessions: count, terminals: count }),
    v.object({ reason: v.picklist(['foreign-writer', 'unknown']) })
  ])
)

const removed = schemaOf<SandboxRemoveReply>()(
  v.union([
    v.object({ deleted: v.literal(true) }),
    v.object({ cancelled: v.literal(true) }),
    v.object({ reason: v.picklist(DELETION_REFUSALS) })
  ])
)

/** Die Namen der Sandboxes, die vor dem Beenden noch umziehen; leer: keine. */
const moving = v.array(v.string())

export const sandbox = {
  /** Legt eine Sandbox an und öffnet sie wie `environments.open`: Danach schließt sich das fragende Fenster. */
  create: request('sandbox.create', { in: none, out: reply }),
  /** Wie `create`, aber das fragende Fenster bleibt offen (Umschalter der Titelzeile). */
  createBeside: request('sandbox.create-beside', { in: none, out: reply }),
  /** Was an dieser Sandbox der zuletzt geöffneten Ordner oder an dieser verwaisten seit ihrem ersten Commit anders ist; sonst `unknown`. */
  changes: request('sandbox.changes', { in: filledPath, out: changes, reads: true }),
  /** Was in dieser Sandbox läuft, für die Rückfrage vor „Sandbox löschen …“ (sandbox-projekt/08). */
  work: request('sandbox.work', { in: filledPath, out: work, reads: true }),
  /** Löscht die Sandbox dieses Fensters oder eine von der Startseite, auch eine verwaiste; die Oberfläche hat vorher gefragt. */
  remove: request('sandbox.remove', { in: filledPath, out: removed }),
  /** Die Pfade, die gerade gelöscht werden: Die Startseite kann erst dabei entstehen. */
  removing: request('sandbox.removing', { in: none, out: v.array(v.string()), reads: true }),
  removingChanged: event('sandbox.removing-changed', v.array(v.string()), { role: 'state' }),
  /** Warum das Löschen der Sandbox dieses Fensters scheiterte, nachdem es wieder aufging; nur einmal, sonst `null`. */
  takeRefusal: request('sandbox.take-refusal', { in: none, out: v.nullable(v.picklist(DELETION_REFUSALS)) }),
  /** Die verwaisten Sandboxes, neueste zuerst (sandbox-projekt/06). */
  orphans: request('sandbox.orphans', { in: none, out: orphans, reads: true }),
  /** Jede neue Liste der verwaisten. */
  orphansChanged: event('sandbox.orphans-changed', orphans, { role: 'state' }),
  /** Die verwaisten, in denen Fremdes arbeitet oder es sich nicht nachsehen lässt. */
  foreignWriters: request('sandbox.foreign-writers', { in: none, out: v.array(v.string()), reads: true }),
  /** „Behalten …“: fragt nach dem Ort und verschiebt eine verwaiste dorthin. */
  keepOrphan: request('sandbox.keep-orphan', { in: filledPath, out: kept }),
  /** Welche Sandboxes gerade umziehen: Ein Fenster kann erst währenddessen entstehen. */
  moving: request('sandbox.moving', { in: none, out: moving, reads: true }),
  movingChanged: event('sandbox.moving-changed', moving, { role: 'state' }),
  /** „Abbrechen“ beim Umzug: Er hört an der nächsten sicheren Stelle auf, und Minimap läuft weiter. */
  stopMoving: request('sandbox.stop-moving', { in: none, out: nothing })
}
