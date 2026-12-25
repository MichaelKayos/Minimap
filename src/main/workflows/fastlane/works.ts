/**
 * Der Stapel für die Ansicht (workflows/90): jede Arbeit der Autopiloten an einem Pull Request, über alle offenen
 * Umgebungen, und an einem Feature, solange es Fastlane ist. Rein aus der letzten Durchsicht (`survey.ts`).
 */
import type { AbsolutePath } from '../../../shared/brands'
import { phaseOf } from '../../../shared/workflows/autopilots/list'
import type { StackSubject, StackWork } from '../../../shared/workflows/autopilots/stack-view'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { TicketRun } from '../../ports/ticket-lane'
import { ongoing } from '../triggers/admission'
import type { Deferred } from '../triggers/deferred'
import type { Activation } from '../triggers/storage'
import { firstAt, type createSurvey, type Member, type Seen, type Work } from './survey'

/** So viele beendete Läufe nennt der Stapel höchstens. */
const ENDED = 50

/** `environment` statt Name und Zugehörigkeit: Beides hängt am Fenster, das fragt. */
type Placed<T> = Omit<T, 'folder' | 'own'> & { environment: AbsolutePath }

/** Was wartet, in der Reihenfolge des Stapels. */
interface Waiting {
  readonly member: Member
  readonly row: Activation
  readonly item: Deferred
}

const TICKET_STATES: Partial<Record<TicketRun['standing'], StackWork['state']>> = {
  working: 'running',
  human: 'needs-you',
  halted: 'halted'
}

/** Der Name des Schritts, der auf einen Menschen wartet; heißt er wie der Autopilot, stünde dasselbe zweimal da. */
function stepOf({ definition, checkpoints }: WorkflowRun): string | undefined {
  const waits = checkpoints.at(-1)?.state.pending.at(0)
  const name = waits && definition.nodes.find(({ id }) => id === waits.nodeId)?.name
  return name === definition.name ? undefined : name
}

const subjectOf = ({ place: { environment } }: Member, { key, pull, feature, marked }: Work) => ({
  key,
  environment,
  ...(pull === undefined ? { feature } : { pull }),
  fastlane: marked === true
})

export function stackWorks(survey: ReturnType<typeof createSurvey>, waiting: readonly Waiting[]): Placed<StackWork>[] {
  function stateOf({ run, halted }: Seen): StackWork['state'] {
    if (halted) return 'halted'
    const phase = phaseOf(run)
    return phase === 'running' && survey.awaitsHuman(run) ? 'needs-you' : phase
  }

  /** Was in der Ansicht steht: der Pull Request und jedes Feature, an dem die Arbeit hängt. */
  function subjects(member: Member, works: readonly Work[], pull: Deferred['pull']) {
    // Nach dem Merge gehört ein Lauf nicht mehr zur Fastlane, aber weiter zu seinem Pull Request.
    const merged = pull ? [{ key: survey.keyOf(member, pull), pull: Number(pull.number), marked: false }] : []
    return (works.length ? works : merged).map((work: Work) => subjectOf(member, work))
  }

  function runWorks(one: Seen): Placed<StackWork>[] {
    const { member, run } = one
    const at = ongoing(run) ? firstAt(run) : (run.checkpoints.at(-1)?.at ?? 0)
    const state = stateOf(one)
    const step = state === 'needs-you' ? stepOf(run) : undefined
    const names = { autopilot: run.definition.name, ...(step && { step }) }
    return subjects(member, survey.worksOfRun(one), run.pull).map((subject) => ({ ...subject, ...names, state, at }))
  }

  /** Ein Ticket ist Arbeit an seinem Feature und an dem Pull Request, an den es gebunden ist. */
  const ticketWork =
    (member: Member, ticket: string, state: StackWork['state'], at: number) =>
    (work: Work): Placed<StackWork> => ({
      ...subjectOf(member, work),
      state,
      ticket,
      at
    })

  const members = survey.members()
  const runs = survey.seen().flatMap(runWorks)
  const isEnded = ({ state }: Pick<StackWork, 'state'>) => state === 'finished' || state === 'stopped'
  const begun = [
    ...runs.filter((one) => !isEnded(one)),
    ...members.flatMap((member) =>
      member.work.runs.flatMap((run) => {
        const state = TICKET_STATES[run.standing]
        return state ? survey.worksOfTicket(member, run).map(ticketWork(member, run.ticket, state, run.since)) : []
      })
    )
  ].toSorted((a, b) => a.at - b.at)
  const deferred = waiting.flatMap(({ member, row, item }): Placed<StackWork>[] => {
    const found = subjects(member, survey.worksOfItem(member, row, item.pull), item.pull)
    return found.map((subject) => ({ ...subject, state: 'waiting', at: item.at ?? 0 }))
  })
  const ready = members.flatMap((member) =>
    member.work.ready.flatMap((one) =>
      survey.worksOfTicket(member, one).map(ticketWork(member, one.ticket, 'waiting', one.since))
    )
  )
  const last = new Map<string, Placed<StackWork>>()
  for (const one of runs.filter(isEnded).toSorted((a, b) => a.at - b.at)) last.set(one.key, one)
  const ended = [...last.values()].toReversed().slice(0, ENDED)
  return [...begun, ...deferred, ...ready, ...ended].filter((one) => one.pull !== undefined || one.fastlane)
}

/** Wofür Angehaltenes ruht, auch wenn an der Fastlane gerade nur etwas wartet. */
export function laneSubject(
  works: readonly Placed<StackWork>[],
  key: string | undefined
): Placed<StackSubject> | undefined {
  const found = works.find((one) => one.key === key)
  if (!found) return undefined
  const { environment, pull, feature } = found
  return { key: found.key, environment, ...(pull === undefined ? { feature } : { pull }) }
}
