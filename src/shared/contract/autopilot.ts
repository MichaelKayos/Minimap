/**
 * Vertrag für den Autopilot (always-on-agents/04): Konfiguration des Ordners
 * lesen und speichern, den Stand des Wächters mit dem Verlauf der Läufe
 * (always-on-agents/07) lesen und verfolgen, „Erneut starten“ und „Fortsetzen“. Die Oberfläche (Knopf und Dialog „Autopilot“,
 * always-on-agents/08) baut darauf. Der Ordner ist der des Fensters.
 */
import * as v from 'valibot'
import { agentProviderIdSchema } from '../agent-provider'
import { MAX_CONCURRENCY, NO_TRIGGER_REASONS, nameSchema, scopeSchema, type AutopilotConfig } from '../autopilot/config'
import { HOLD_REASONS } from '../autopilot/queue'
import { MAX_RUNS, RUN_OUTCOMES, type AutopilotRunView, type AutopilotView } from '../autopilot/runs'
import { affectedSchema, autopilotPermissionModes, UNATTENDED_START_REASONS } from '../autopilot/unattended-start'
import {
  pauseSchema,
  RETRY_REASONS,
  type AutopilotState,
  type FailedStart,
  type RetryOutcome
} from '../autopilot/watch'
import { failureSchema } from '../failure'
import { NEW_WORKTREE_REASONS } from '../git/worktree-preparation'
import { efforts, sessionModelSchema } from '../new-session'
import { event, message, none, nothing, request, schemaOf } from './define'
import { filledPath, MAX_PATH, path, sessionId } from './values'

/** So viele Tickets nennt eine Liste des Stands höchstens. */
const MAX_LISTED = 100_000

const id = nameSchema

const autopilotConfig = schemaOf<AutopilotConfig>()(
  v.object({
    trigger: id,
    scope: scopeSchema,
    on: v.boolean(),
    concurrency: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_CONCURRENCY)),
    templates: v.object({ 'auto-ticket': v.optional(id), 'auto-bug-ticket': v.optional(id) }),
    provider: v.optional(agentProviderIdSchema),
    model: v.optional(sessionModelSchema),
    effort: v.optional(v.picklist(efforts)),
    permissionMode: v.optional(v.picklist(autopilotPermissionModes))
  })
)

/** Die Felder von `StartFailureFacts` (`unattended-start.ts`), für gemerkte Fehlstarts und Läufe. */
const failureFacts = {
  worktree: v.optional(path),
  output: v.optional(v.string()),
  affected: v.optional(affectedSchema),
  worktreeReason: v.optional(v.picklist(NEW_WORKTREE_REASONS)),
  failure: v.optional(failureSchema.entries.kind),
  launched: v.optional(v.literal(true)),
  sessionId: v.optional(sessionId)
}

const failedStart = schemaOf<FailedStart>()(
  v.object({
    ticket: path,
    reason: v.picklist(UNATTENDED_START_REASONS),
    at: v.number(),
    copyPending: v.optional(v.literal(true)),
    ...failureFacts
  })
)

/** Ohne die Ausgabe und was die Ursache betrifft: Die zeigt „Hängengeblieben“ (`AutopilotRunView`). */
const { output: _output, affected: _affected, ...runFacts } = failureFacts

const listed = <T extends v.GenericSchema>(item: T) => v.pipe(v.array(item), v.maxLength(MAX_LISTED))

const autopilotRun = schemaOf<AutopilotRunView>()(
  v.object({
    ticket: path,
    title: v.optional(v.string()),
    start: v.number(),
    end: v.optional(v.number()),
    result: v.picklist(RUN_OUTCOMES),
    reason: v.optional(v.picklist(UNATTENDED_START_REASONS)),
    ...runFacts,
    manual: v.optional(v.literal(true))
  })
)

const autopilotState = schemaOf<AutopilotState>()(
  v.object({
    known: v.boolean(),
    on: v.boolean(),
    paused: v.optional(pauseSchema),
    concurrency: v.number(),
    running: v.number(),
    trigger: v.union([
      v.undefined(),
      v.variant('kind', [
        v.object({ kind: v.literal('set'), column: id }),
        v.object({ kind: v.literal('fallback'), column: id }),
        v.object({ kind: v.literal('none'), reason: v.picklist(NO_TRIGGER_REASONS) })
      ])
    ]),
    starting: listed(path),
    pickable: listed(v.object({ ticket: path, worktree: v.optional(path) })),
    held: listed(v.object({ ticket: path, reason: v.picklist(HOLD_REASONS) })),
    claimed: listed(v.object({ ticket: path, worktree: path })),
    stuck: listed(v.object({ ticket: path, worktree: v.optional(path), failed: v.optional(failedStart) }))
  })
)

/** Der Stand mit den letzten Läufen des Ordners, die ältesten zuerst. */
const autopilotView = schemaOf<AutopilotView>()(
  v.object({ ...autopilotState.entries, runs: v.pipe(v.array(autopilotRun), v.maxLength(MAX_RUNS)) })
)

const retryOutcome = schemaOf<RetryOutcome>()(
  v.union([v.object({ sessionId }), v.object({ reason: v.picklist(RETRY_REASONS) })])
)

export const autopilot = {
  /** Die Konfiguration des Ordners; ohne gespeicherte die Vorgaben. */
  config: request('autopilot.config', { in: none, out: autopilotConfig, reads: true }),
  /** „Übernehmen“ im Dialog (Q31): speichert lokal je Rechner und Ordner (Q4); der Wächter holt danach. */
  saveConfig: request('autopilot.save-config', { in: autopilotConfig, out: nothing }),
  /** Der Stand des Wächters des Ordners, mit dem Verlauf der Läufe (`runs`, ohne Ausgabe). */
  state: request('autopilot.state', { in: none, out: autopilotView, reads: true }),
  /** Der Stand oder der Verlauf hat sich geändert; geht an die Fenster des Ordners. */
  changed: event('autopilot.changed', autopilotView),
  /** „Erneut starten“ (Q36): genau dieses Ticket, sofort. */
  retry: request('autopilot.retry', {
    in: v.object({ ticket: v.pipe(filledPath, v.maxLength(MAX_PATH)) }),
    out: retryOutcome
  }),
  /** „Fortsetzen“: hebt „angehalten“ auf (Q14). */
  resume: request('autopilot.resume', { in: none, out: nothing }),
  /** Der Dialog „Autopilot“ ist auf oder zu (Q47): Solange er offen ist, liest der Wächter auch ausgeschaltet. */
  dialog: message('autopilot.dialog', { in: v.object({ open: v.boolean() }) })
}
