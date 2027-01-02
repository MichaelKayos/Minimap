import type { IncrementPlan } from '../ports/increment-plan'
import { rankQueue } from './rank-queue'
import { columnOf, isReviewColumn } from '../../shared/workflow/board'
import { ticketWorktreeAmong } from '../../shared/git/worktree-preselect'
import { DEFAULT_REVIEW_LIMIT, startSettingsOf, type AutopilotConfig } from '../../shared/autopilot/config'
import { autopilotQueue, type RemoteClaim, type AutopilotQueue } from '../../shared/autopilot/queue'
import { withHalts } from '../../shared/autopilot/run-halt'
import type { AskedQuestion, HeldSession, UnsentDecision } from '../../shared/autopilot/run-waits'
import { needsTicketCopy, type FailedStart } from '../../shared/autopilot/watch'
import type { WorktreeView } from '../../shared/git/worktrees'
import type { Session } from '../../shared/session'
import type { WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import type { TicketStartSettings } from './start-ticket'

/** Was eine Lesung findet; ohne Lesung (`look` gibt `undefined`), solange der Wächter nicht alles kennt. */
export interface Look {
  pendingStarts?: readonly import('../../shared/autopilot/slots').PendingStart[] | undefined
  increments?: IncrementPlan | undefined
  /** Der Inkrementplan war nicht lesbar: genug für die Zeitgrenze, nicht für einen Start. */
  planMissing?: true
  claims?: RemoteClaim[] | undefined
  /** Eigene Worktrees, deren Stand noch nicht in HEAD steckt. */
  owned?: readonly WorktreeView[]
  issues?: ReadonlyMap<string, 'dirty' | 'diverged'> | undefined
  /** Wann die Lesung begann: Was danach scheiterte, kann sie nicht sehen. */
  seenSince: number
  workflow: WorkflowConfig
  snapshot: WorkflowSnapshot
  worktrees: readonly WorktreeView[]
  sessions: readonly Session[]
  /** Die Sessions mit offener Entscheidungsanmeldung (Q94); sie halten ihr Ticket. */
  deciding?: readonly string[] | undefined
  /** Freigegebene Entscheidungen, die nicht hinausgingen (cli-aufrufe/53). */
  unsent?: readonly UnsentDecision[] | undefined
  asked?: readonly AskedQuestion[] | undefined
  resumed?: readonly HeldSession[] | undefined
  asking?: readonly HeldSession[] | undefined
  /** Chats, die auch beendet von selbst weitermachen (`wakingSessions`). */
  waking?: readonly string[] | undefined
  /** Tickets, deren Session für eine Fastlane ruht (`run-halt.ts`). */
  halted?: readonly string[] | undefined
}

/** Eben fortgesetzt oder gleich gefragt: Auch sie halten ihr Ticket, ohne dass die Session gerade arbeitet. */
export const heldSessions = ({ resumed = [], asking = [] }: Pick<Look, 'resumed' | 'asking'>): HeldSession[] => [
  ...resumed,
  ...asking
]

/** Wer noch weitermacht und sein Ticket darum auch beendet hält. */
export const awaitedSessions = ({
  deciding = [],
  waking = [],
  ...held
}: Pick<Look, 'deciding' | 'waking' | 'resumed' | 'asking'>): string[] => [
  ...deciding,
  ...heldSessions(held).map(({ sessionId }) => sessionId),
  ...waking
]

/** Die gleiche Entscheidung bei der Auswahl und unmittelbar vor dem CLI-Aufruf. */
export function queueFor(
  { increments, claims, seenSince, owned = [], issues, workflow, snapshot, worktrees, sessions, ...held }: Look,
  autopilot: AutopilotConfig,
  startingPath?: string
) {
  const queue = autopilotQueue({
    issues,
    claims,
    now: seenSince,
    workflow,
    autopilot,
    features: snapshot.features,
    tickets: snapshot.tickets,
    doneInMain: snapshot.doneInMain,
    worktrees,
    sessions,
    deciding: [...(held.deciding ?? []), ...heldSessions(held).map(({ sessionId }) => sessionId)],
    waking: held.waking
  })
  const limit = autopilot.reviewLimit ?? DEFAULT_REVIEW_LIMIT
  if (limit > 0 && owned.length >= limit) {
    const count = snapshot.tickets.filter((ticket) => {
      if (!isReviewColumn(columnOf(ticket, workflow), workflow)) return false
      const tree = ticketWorktreeAmong(owned, ticket)
      return !!tree
    }).length
    if (count >= limit) queue.waitingReview = count
  }
  return withHalts(increments ? rankQueue(queue, increments, startingPath) : queue, held.halted ?? [])
}

export function selectedSettings(
  path: string,
  queue: AutopilotQueue,
  config: AutopilotConfig,
  refresh: () => Promise<AutopilotQueue | undefined>
): TicketStartSettings | undefined {
  if (queue.waitingReview) return undefined
  const selected = queue.pickable.find(({ ticket }) => ticket.path === path)
  if (!selected) return undefined
  const hash = selected.ticket.hash
  return {
    ...startSettingsOf(config),
    selection: {
      hash,
      async eligible() {
        const fresh = await refresh()
        return (
          !fresh?.waitingReview &&
          (fresh?.pickable.some(({ ticket }) => ticket.path === path && ticket.hash === hash) ?? false)
        )
      }
    }
  }
}

/** Ein Kopierfehler am Ticket lässt die alte HEAD-Fassung zurück. Die Vorbereitung steht noch aus. */
export function retrySettings(config: AutopilotConfig, last?: FailedStart): TicketStartSettings {
  const settings = startSettingsOf(config)
  if (last && needsTicketCopy(last)) return { ...settings, verifyCopy: true, prepare: true }
  return last?.reason === 'prepare-failed' ? { ...settings, prepare: true } : settings
}
