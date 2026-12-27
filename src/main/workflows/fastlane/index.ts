/**
 * Die Fastlane dieses Rechners über alle offenen Umgebungen (workflows/88): Arbeitet ein Autopilot an ihr, ruhen die Läufe
 * aller übrigen, und nur an ihr startet noch etwas. Der Ticket-Autopilot jeder Umgebung zählt ebenso (workflows/89): Ein
 * Ticket ist Arbeit an seinem Feature, und was er anhält, sagt ihm `tickets.ts`.
 *
 * Der gewünschte Stand folgt in jedem Takt neu aus Laufjournal, Stapel und gelesenem Stand (`survey.ts`, `lanes.ts`);
 * `act` gleicht nur die Differenz aus. Darum gibt es kein Ereignis, das jemand verpassen könnte, und nach einem Neustart
 * sagt das Journal, was angehalten ist. Im Speicher steht nur, wer zuletzt hielt (`turn`): So hält die Lücke zwischen
 * zwei Läufen, und eine zweite Fastlane kommt vor der übrigen Arbeit dran.
 *
 * Diese eine Stelle sieht auch, wenn zwei Umgebungen dasselbe Repository zeigen: Einen Pull Request bearbeitet nur eine.
 */
import { byRank } from '../../../shared/workflows/autopilots/stack'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import { ongoing } from '../triggers/admission'
import type { Deferred } from '../triggers/deferred'
import type { LaneSource, Turn } from '../triggers/lane'
import { createStack } from '../triggers/stack'
import type { Activation } from '../triggers/storage'
import { byEntry, holding, type Lane } from './lanes'
import { ticketTurns } from './tickets'
import { laneSubject, stackWorks } from './works'
import { createSurvey, firstAt, type Controls, type Member, type Place, type Seen, type Work } from './survey'

/** So lange nach dem Start der App bleibt Angehaltenes, bis sich zeigt, ob seine Fastlane noch arbeitet. */
const STARTING = 60_000
/** So lange wartet ein neuer Versuch anzuhalten, solange sich der Lauf nicht bewegt: Jeder fragt die CLI. */
const PATIENCE = 30_000
/** So lange darf eine angehaltene Fastlane nicht zu wecken sein, bevor die übrige Arbeit weitergeht. */
const STUCK = 30 * 60_000
/** Gründe, die sich erst ändern, wenn sich der Lauf bewegt. */
const FINAL: readonly string[] = ['failed', 'unsupported', 'not-autopilot', 'ended', 'paused', 'missing']

const isOf = (works: readonly Work[], key: string | undefined) =>
  key !== undefined && works.some((work) => work.key === key)

/** Der Platz einer Umgebung an dieser Stelle. */
export type Seat = ReturnType<ReturnType<typeof createFastlane>['seat']>

export function createFastlane(data: Pick<WorkflowProfile, 'runs' | 'triggers'>, now: () => number = Date.now) {
  const survey = createSurvey(data, now)
  const born = now()
  /** Wer zuletzt hielt oder als Nächstes dran ist, und seit wann. */
  let turn: string | undefined
  let given = born
  /** Seit dem Start der App stand schon einmal fest, wer hält; vorher sagt nur das Journal, dass jemand hielt. */
  let decided = false
  /** Fastlanes, deren angehaltener Lauf sich nicht wecken lässt. */
  const stuck = new Set<string>()
  /** Läufe, die ein Mensch während dieses Halts selbst fortsetzte. */
  const spared = new Set<string>()
  const refused = new Map<string, { count: number; until: number }>()
  /** Läufe, deren Halt noch auf eine Antwort wartet. */
  const asked = new Set<string>()
  const busy = new Set<string>()

  const someHalted = () => survey.seen().some(({ halted }) => halted) || survey.haltedTickets().length > 0
  /** Etwas ist angehalten, und seit dem Start der App ist offen, wofür. */
  const lost = () => !decided && someHalted()
  const starting = () => lost() && now() - born < STARTING

  /**
   * Die Fastlane, die jetzt hält: bei mehreren der ältere Eintrag. Ist GitHub seit dem Start der App noch nicht gelesen,
   * kann es jeder Lauf sein, der arbeitet (`marked` fehlt): Dann bleibt es, wie es ist.
   */
  function first(): Lane | undefined {
    const unknown = lost()
    const all = survey.lanes().filter((lane) => holding(lane, unknown || lane.key === turn, now(), given))
    return all.toSorted(byEntry)[0]
  }
  const holder = () => first()?.key ?? turn

  function give(key: string | undefined) {
    decided = true
    if (key === turn) return
    turn = key
    given = now()
    refused.clear()
    spared.clear()
  }

  /** Niemand hält mehr: Die nächste Fastlane ist dran, bevor die übrige Arbeit weitergeht. */
  async function handOver() {
    for (const lane of survey.lanes().toSorted(byEntry)) if (await takesOver(lane)) return
    give(undefined)
  }

  /** Ob es an dieser Fastlane weitergeht: Ihr Angehaltenes wird geweckt, ein Ticket startet, oder etwas Wartendes beginnt. */
  async function takesOver({ key, marked, runs, waiting, ready }: Lane): Promise<boolean> {
    if (!marked || stuck.has(key)) return false
    if (ready.length || runs.some(({ standing }) => standing === 'halted')) {
      if (turn !== key || now() - given <= STUCK) {
        give(key)
        return true
      }
      stuck.add(key)
      return false
    }
    if (!waiting.length) return false
    give(key)
    for (const member of new Set(survey.rows().map((one) => one.member)))
      if (waitsIn(member, key)) await member.controls?.drain(member.place.page())
    return !!first()
  }

  const waitsIn = (member: Member, key: string) =>
    survey
      .rows()
      .some(
        (one) =>
          one.member === member &&
          one.row.deferred?.some(({ pull }) => isOf(survey.worksOfItem(member, one.row, pull), key))
      )

  /** Hält an oder setzt fort; ein Lauf tut immer nur eines, und was offen bleibt, holt der nächste Takt nach. */
  function apply({ member, run }: Seen, kind: 'halt' | 'resume') {
    const { runId } = run
    const { controls, place } = member
    if (!controls || busy.has(runId)) return
    busy.add(runId)
    const work = kind === 'halt' ? halt(controls, runId, place) : controls.halts.resume(runId, place.page())
    void work.catch(() => undefined).finally(() => busy.delete(runId))
  }

  async function halt({ halts }: Controls, runId: string, place: Place) {
    const result = await halts.halt(runId, 'fastlane', place.page())
    if ('state' in result) return void (result.state === 'halting' && asked.add(runId))
    survey.read()
    const count = survey.seen().find(({ run }) => run.runId === runId)?.run.checkpoints.length ?? 0
    refused.set(runId, { count, until: FINAL.includes(result.reason) ? Infinity : now() + PATIENCE })
  }

  function mayHalt({ run }: Seen) {
    const before = refused.get(run.runId)
    if (before?.count === run.checkpoints.length && now() < before.until) return false
    return ongoing(run) && !spared.has(run.runId)
  }

  function act() {
    const key = holder()
    for (const one of survey.seen()) {
      const { runId } = one.run
      if (key === undefined || isOf(survey.worksOfRun(one), key)) {
        if (one.halted || asked.delete(runId)) apply(one, 'resume')
      } else if (one.halted) asked.delete(runId)
      else if (mayHalt(one)) apply(one, 'halt')
    }
  }

  async function pass() {
    if (!(await survey.look())) return
    const lane = first()
    if (lane?.marked) {
      stuck.delete(lane.key)
      give(lane.key)
    } else if (lane || starting()) return
    else if (turn !== undefined || someHalted()) await handOver()
    act()
  }

  const tickets = ticketTurns(
    survey,
    {
      first,
      holder,
      starting,
      stuck,
      next: () =>
        survey
          .lanes()
          .filter(({ key, marked, ready }) => marked && ready.length && !stuck.has(key))
          .toSorted(byEntry)[0]?.key
    },
    now
  )

  let settling: Promise<void> | undefined
  let again = false
  /** Gleicht alle offenen Umgebungen ab; läuft es schon, folgt genau ein weiterer Durchgang. */
  function settle(): Promise<void> {
    again = true
    settling ??= (async () => {
      while (again) {
        again = false
        await pass()
        tickets.tell()
      }
    })().finally(() => (settling = undefined))
    return settling
  }

  /** Ob eine andere offene Umgebung an demselben Pull Request arbeitet. */
  function elsewhere(member: Member, { id }: Activation, pull: NonNullable<Deferred['pull']>): Turn | undefined {
    const key = survey.keyOf(member, pull)
    const all = survey.seen().filter((one) => one.run.pull && survey.keyOf(one.member, one.run.pull) === key)
    const latest = (own: boolean) =>
      Math.max(
        0,
        ...all.filter((one) => (one.member === member) === own && isOn(one, id)).map((one) => firstAt(one.run))
      )
    if (latest(false) > latest(true)) return 'done'
    const others = all.some((one) => one.member !== member && !one.run.pull?.mergedInto && ongoing(one.run))
    return others && !pull.mergedInto ? 'later' : undefined
  }
  /** Ein Lauf dieses Autopiloten, der in seiner Umgebung noch an ist. */
  const isOn = ({ member, run }: Seen, id: string) =>
    run.definition.id === id && survey.rows().some((one) => one.member === member && one.row.id === id)

  function turnOf(member: Member, row: Activation, { pull }: Deferred): Turn {
    const other = pull && elsewhere(member, row, pull)
    if (other) return other
    const key = holder()
    const works = survey.worksOfItem(member, row, pull)
    if (key !== undefined) return isOf(works, key) ? 'first' : 'later'
    if (works.some(({ marked }) => marked)) return 'first'
    return starting() ? 'later' : 'free'
  }

  const laneOf = (member: Member): NonNullable<LaneSource['lane']> => ({
    turnOf: (row, item) => turnOf(member, row, item),
    beside(row, item) {
      const works = survey.worksOfItem(member, row, item.pull)
      // Nur die Fastlane zählt: An einem ruhigen Feature, das sie auch nennt, arbeitet vielleicht noch anderes.
      const key = (works.find((work) => work.key === holder()) ?? works.find(({ marked }) => marked) ?? works[0])?.key
      return survey.seen().flatMap((one) => (isOf(survey.worksOfRun(one), key) ? [] : [one.run.runId]))
    },
    leads: (row, item) => survey.worksOfItem(member, row, item.pull).some(({ marked }) => marked),
    holds: () => holder() !== undefined || starting(),
    started(run) {
      survey.add(member, run)
      const lane = first()
      if (!lane?.marked || !isOf(survey.worksOfRun({ member, run }), lane.key)) return
      give(lane.key)
      void settle().catch(() => undefined)
    }
  })

  return {
    seat(place: Place) {
      const member = survey.join(place)
      place.tickets?.join({
        turnOf: (ticket) => tickets.turnOf(member, ticket),
        rests: (ticket) => tickets.rests(member, ticket),
        changed() {
          survey.readTickets(member)
          void settle().catch(() => undefined)
        }
      })
      return {
        /** Der Laufmonitor der Umgebung ist bereit. */
        attach(controls: Controls) {
          member.controls = controls
          survey.read()
        },
        ...laneOf(member),
        /** Ein Mensch setzt den Lauf selbst fort: Bis zum Ende dieses Halts bleibt er am Arbeiten. */
        spare: (runId: string) => void spared.add(runId),
        settle
      }
    },
    /**
     * Für die Ansicht (workflows/90): worauf Angehaltenes wartet (`lane`), der Stapel über alle offenen Umgebungen und die
     * angehaltenen Tickets.
     */
    overview() {
      const key = holder()
      const waiting = survey.rows().flatMap(({ member, row }) => {
        const { environment, facts } = member.place
        return createStack({ environment, facts, lane: laneOf(member) })
          .ordered([row])
          .map(({ item, rank }) => ({ rank, member, row, item }))
      })
      const ordered = waiting.toSorted((a, b) => byRank(a.rank, b.rank))
      const works = stackWorks(survey, ordered)
      return {
        lane: laneSubject(works, key),
        works,
        haltedTickets: survey
          .haltedTickets()
          .map(({ member, run }) => ({ environment: member.place.environment, ticket: run.ticket }))
      }
    }
  }
}
