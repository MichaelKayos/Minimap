/**
 * Vertrag für den Autopilot (always-on-agents/04): Konfiguration des Ordners
 * lesen und speichern, den Stand des Wächters mit dem Verlauf der Läufe
 * (always-on-agents/07) lesen und verfolgen, „Erneut starten“ und „Fortsetzen“. Die Oberfläche (Knopf und Dialog „Autopilot“,
 * always-on-agents/08) baut darauf. Der Ordner ist der des Fensters.
 */
import * as v from 'valibot'
import { RETRY_REASONS, type RetryOutcome } from '../autopilot/retry'
import { prOptionRequest, prOptionResult } from '../autopilot/pr-options'
import { prBatch, prPreview, prOutcome, prBinding } from '../autopilot/pull-request'
import { agentProviderIdSchema } from '../agent-provider'
import {
  fetchMinutesSchema,
  reviewLimitSchema,
  timeLimitSchema,
  MAX_CONCURRENCY,
  NO_TRIGGER_REASONS,
  nameSchema,
  scopeSchema,
  type AutopilotConfig
} from '../autopilot/config'
import { HOLD_REASONS } from '../autopilot/queue'
import { MAX_RUNS, RUN_OUTCOMES, type AutopilotRunView, type AutopilotView } from '../autopilot/runs'
import { AUTOPILOT_LIMITS, stopFailureSchema } from '../autopilot/run-limit'
import { autopilotProfiles } from '../autopilot/autopilot-profile'
import { affectedSchema, UNATTENDED_START_REASONS } from '../autopilot/unattended-start'
import { SYNC_PROBLEMS, pauseSchema, type AutopilotState, type FailedStart } from '../autopilot/watch'
import { ADOPT_REASONS, type AdoptOutcome } from '../autopilot/selection-offer'
import { accountLimit } from '../provider-quota'
import { accountNeed } from '../autopilot/account-wait'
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
    fetchMinutes: v.optional(fetchMinutesSchema),
    on: v.boolean(),
    cleanupMerged: v.optional(v.boolean()),
    reviewLimit: v.optional(reviewLimitSchema),
    timeLimit: v.optional(timeLimitSchema),
    concurrency: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_CONCURRENCY)),
    templates: v.object({ 'auto-ticket': v.optional(id), 'auto-bug-ticket': v.optional(id) }),
    provider: v.optional(agentProviderIdSchema),
    model: v.optional(sessionModelSchema),
    effort: v.optional(v.picklist(efforts)),
    profile: v.optional(v.picklist(autopilotProfiles))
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
    cleanedAt: v.optional(v.number()),
    start: v.number(),
    end: v.optional(v.number()),
    result: v.picklist(RUN_OUTCOMES),
    limit: v.optional(v.picklist(AUTOPILOT_LIMITS)),
    reason: v.optional(v.picklist(UNATTENDED_START_REASONS)),
    ...runFacts,
    pullRequest: v.optional(prBinding),
    manual: v.optional(v.literal(true)),
    question: v.optional(v.object({ threadId: v.string(), messageId: v.string() }))
  })
)

const autopilotState = schemaOf<AutopilotState>()(
  v.object({
    runningHeadless: v.optional(v.boolean()),
    waitingReview: v.optional(v.number()),
    limit: v.optional(accountLimit),
    account: v.optional(accountNeed),
    known: v.boolean(),
    syncProblem: v.optional(v.picklist(SYNC_PROBLEMS)),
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
    remote: v.optional(
      listed(
        v.object({
          ticket: path,
          branch: v.string(),
          url: v.optional(
            v.pipe(v.string(), v.regex(/^https:\/\/github\.com\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+\/pull\/\d+$/))
          ),
          until: v.number()
        })
      )
    ),
    claimed: listed(v.object({ ticket: path, worktree: path })),
    stuck: listed(
      v.object({
        ticket: path,
        worktree: v.optional(path),
        syncProblem: v.optional(v.picklist(['dirty', 'diverged'])),
        failed: v.optional(failedStart)
      })
    ),
    stopFailures: v.optional(listed(stopFailureSchema)),
    selectionOffer: v.optional(v.object({ features: listed(id) }))
  })
)

/** Der Stand mit den letzten Läufen des Ordners, die ältesten zuerst. */
const autopilotView = schemaOf<AutopilotView>()(
  v.object({ ...autopilotState.entries, runs: v.pipe(v.array(autopilotRun), v.maxLength(MAX_RUNS)) })
)

const adoptOutcome = schemaOf<AdoptOutcome>()(
  v.union([
    v.object({ adopted: listed(id) }),
    v.object({ reason: v.picklist(ADOPT_REASONS), features: v.optional(listed(id)) })
  ])
)

const retryOutcome = schemaOf<RetryOutcome>()(
  v.union([v.object({ sessionId }), v.object({ reason: v.picklist(RETRY_REASONS) })])
)

export const autopilot = {
  prOptions: request('autopilot.pr-options', {
    in: v.object({ id: prBinding.entries.id }),
    out: prOptionResult,
    reads: true
  }),
  savePrOptions: request('autopilot.save-pr-options', { in: prOptionRequest, out: prOptionResult }),
  prPreview: request('autopilot.pr-preview', {
    in: v.object({ id: prBinding.entries.id }),
    out: prPreview,
    reads: true
  }),
  prStart: request('autopilot.pr-start', { in: prBatch, out: prOutcome }),
  /** Die Konfiguration des Ordners; ohne gespeicherte die Vorgaben. */
  config: request('autopilot.config', { in: none, out: autopilotConfig, reads: true }),
  /** „Übernehmen“ im Dialog (Q31): speichert lokal je Rechner und Ordner (Q4); der Wächter holt danach. */
  saveConfig: request('autopilot.save-config', { in: autopilotConfig, out: nothing }),
  /** Der Stand des Wächters des Ordners, mit dem Verlauf der Läufe (`runs`, ohne Ausgabe). */
  state: request('autopilot.state', { in: none, out: autopilotView, reads: true }),
  /** Der Stand oder der Verlauf hat sich geändert; geht an die Fenster des Ordners. */
  changed: event('autopilot.changed', autopilotView, { role: 'state' }),
  /** „Erneut starten“ (Q36): genau dieses Ticket, sofort. */
  retry: request('autopilot.retry', {
    in: v.object({ ticket: v.pipe(filledPath, v.maxLength(MAX_PATH)) }),
    out: retryOutcome
  }),
  /** „Fortsetzen“: hebt „angehalten“ auf (Q14). */
  resume: request('autopilot.resume', { in: none, out: nothing }),
  /**
   * „Auswahl ins Repo übernehmen“ (always-on-agents/20, Q109): markiert die
   * Features der lokalen Auswahl in ihrer `spec.md` und löscht danach die
   * Auswahl; scheitert eine `spec.md`, bleibt die Auswahl (`write-failed`).
   */
  adoptSelection: request('autopilot.adopt-selection', { in: none, out: adoptOutcome }),
  /** Der Dialog „Autopilot“ ist auf oder zu (Q47): Solange er offen ist, liest der Wächter auch ausgeschaltet. */
  dialog: message('autopilot.dialog', { in: v.object({ open: v.boolean() }) })
}
