/**
 * Was die Fastlane über alle offenen Umgebungen sieht (workflows/88): die Läufe der Autopiloten, was bei ihnen wartet und
 * woran sie arbeiten. Zwischen zwei Durchsichten gilt der gemerkte Stand; was seitdem startete, steht schon darin (`add`).
 */
import type { AbsolutePath } from '../../../shared/brands'
import { isAccepted, isFastlane } from '../../../shared/pr-labels'
import { haltOf } from '../../../shared/workflows/halt'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { PullOrigin } from '../../../shared/workflows/pull-origin'
import { triggerOf } from '../../../shared/workflows/triggers'
import { featureFolderOf } from '../../../shared/workflow/paths'
import type { WindowConnection } from '../../ports/connection'
import type { LaneTicket, TicketLane, TicketWork } from '../../ports/ticket-lane'
import type { WatchedPull } from '../../ports/pull-request-watch'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { createHalts } from '../halts'
import { caller, descendants } from '../runs/family'
import { ongoing } from '../triggers/admission'
import type { FactSources } from '../triggers/facts-wait'
import type { ClaimSource } from '../triggers/pull-claim'
import type { Activation } from '../triggers/storage'
import type { Lane, LaneReading, LaneRun } from './lanes'

/** Eine Umgebung, wie der Hauptprozess sie zeigt. */
export interface Place extends Pick<FactSources, 'facts'>, ClaimSource {
  environment: AbsolutePath
  /** Ihr Fenster; ohne eines ist sie zu, und ihre Läufe zählen nicht. */
  page(): WindowConnection | undefined
  /** Ob das Feature in diesem Ordner Vorrang hat und noch nicht abgenommen ist; ohne Wert ist es gerade nicht lesbar. */
  feature?: ((folder: string) => Promise<boolean | undefined>) | undefined
  /** Der Ticket-Autopilot dieser Umgebung (workflows/89). */
  tickets?: TicketLane | undefined
}

/** Was die Fastlane vom Laufmonitor der Umgebung braucht. */
export interface Controls {
  /** Startet, was wartet und jetzt darf. */
  drain(page?: WindowConnection): Promise<unknown>
  halts: Pick<ReturnType<typeof createHalts>, 'halt' | 'resume' | 'resting'>
}

export interface Member {
  readonly place: Place
  controls?: Controls | undefined
  /** Seit wann sie ihren Platz hat, und ob sie seitdem schon einmal durchgesehen ist. */
  readonly since: number
  looked: boolean
  /** Woran ihr Ticket-Autopilot zuletzt arbeitete. */
  work: TicketWork
}

/** Woran ein Lauf arbeitet oder ein Wartendes arbeiten will: ein offener Pull Request oder ein Feature. */
export interface Work {
  readonly key: string
  /** Die Nummer des Pull Requests oder der Ordner des Features; eines von beiden steht da. */
  readonly pull?: number | undefined
  readonly feature?: string | undefined
  /** Ob es Vorrang hat und noch nicht abgenommen ist; ohne Wert ist es nicht lesbar. */
  readonly marked: boolean | undefined
  readonly github?: Lane['github']
}

/** Ein Lauf eines Autopiloten, je Familie der erste Aufrufer. */
export interface Seen {
  readonly member: Member
  readonly run: WorkflowRun
  readonly halted: boolean
}

type Row = Pick<Activation, 'trigger'>
type Stored = Pick<WorkflowProfile, 'runs' | 'triggers'>

const stampOf = ({ runId, checkpoints }: WorkflowRun) => runId + ':' + String(checkpoints.length)
export const firstAt = ({ checkpoints }: WorkflowRun) => checkpoints[0]?.at ?? 0

/** Der Ordner des Features, an dessen Ticket oder `spec.md` der Auslöser hängt. */
function featureOf(trigger: ReturnType<typeof triggerOf>): string | undefined {
  if (trigger?.kind === 'ticket') return featureFolderOf(trigger.path)
  return trigger?.kind === 'feature' ? trigger.path.split('/').slice(0, -1).join('/') : undefined
}
const featureOfRun = (run: WorkflowRun) => featureOf(triggerOf(run.definition))
const featureKey = ({ place }: Member, folder: string) => `${place.environment}:${folder}`

const NO_WORK: TicketWork = { runs: [], ready: [] }

/** Für dieselbe Arbeit gilt das jüngere Lesen von GitHub; aus demselben Lesen zählt eine laufende CI. */
function latestOf(one: Work, other: Work): Work {
  if (!one.github || !other.github) return one.github ? one : other
  const [before, after] = [one.github.reading, other.github.reading]
  if ((after?.at ?? -1) !== (before?.at ?? -1)) return (after?.at ?? -1) > (before?.at ?? -1) ? other : one
  return after?.checking ? other : one
}

export function createSurvey(data: Stored, now: () => number) {
  const members = new Map<AbsolutePath, Member>()
  /** Der zuletzt gelesene Stand je Umgebung: Ein gescheitertes Lesen nimmt niemandem den Vorrang. */
  const known = new Map<AbsolutePath, readonly WatchedPull[]>()
  const features = new Map<string, boolean>()
  /** Features, nach deren Marke schon einmal gefragt ist, auch ohne lesbare Antwort. */
  const asked = new Set<string>()
  /** Läufe, die nur auf einen Menschen warten, mit ihrem Prüfpunkt: Bewegt sich einer, arbeitet er wieder. */
  let resting: ReadonlySet<string> = new Set()
  let seen: Seen[] = []
  let rows: { member: Member; row: Activation }[] = []

  const isOpen = ({ place, controls }: Member) => !!controls && !!place.page()

  function keyOf({ place }: Member, pull: { number: string }): string {
    const { environment, claims } = place
    return claims?.()?.keyOf(environment, Number(pull.number)) ?? `${environment}#${pull.number}`
  }

  /** Das letzte gelungene Lesen auf GitHub und die zuletzt gelesenen Pull Requests. */
  function pullsOf({ place: { environment, facts } }: Member) {
    const latest = facts?.()?.latest(environment)
    const current = latest && !('reason' in latest) ? latest : undefined
    if (current) known.set(environment, current.pulls)
    return { current, pulls: known.get(environment) }
  }

  /** Ein Pull Request und, solange er offen und nicht abgenommen ist, die Features, deren Tickets sein Datensatz nennt. */
  function pullWorks(member: Member, pull: { number: string }): Work[] {
    const { current, pulls } = pullsOf(member)
    const found = pulls?.find(({ number }) => String(number) === pull.number)
    // Ein geschlossener fehlt im nächsten Lesen ganz.
    const marked = pulls && !!found?.open && isFastlane(found.labels) && !isAccepted(found)
    const reading: LaneReading | undefined = current && {
      at: current.at,
      until: current.until,
      checking: found?.checks === 'running'
    }
    const number = Number(pull.number)
    const { environment, facts } = member.place
    const named = found?.open && !isAccepted(found) ? facts?.()?.featuresOf?.(environment, number) : undefined
    const github = { reading }
    return [
      { key: keyOf(member, pull), pull: number, marked, github },
      ...(named ?? []).map((feature) => ({ ...featureWork(member, feature), github }))
    ]
  }

  function featureWork(member: Member, feature: string): Work {
    const key = featureKey(member, feature)
    return { key, feature, marked: features.get(key) }
  }

  /** Nach dem Merge ist die Arbeit an der Fastlane getan: Ein Lauf danach gehört nicht mehr zu ihr. */
  function worksOf(member: Member, pull: PullOrigin | undefined, feature: string | undefined): Work[] {
    if (pull) return pull.mergedInto ? [] : pullWorks(member, pull)
    return feature === undefined ? [] : [featureWork(member, feature)]
  }

  const worksOfRun = ({ member, run }: Pick<Seen, 'member' | 'run'>) => worksOf(member, run.pull, featureOfRun(run))
  const worksOfItem = (member: Member, { trigger }: Row, pull: PullOrigin | undefined) =>
    worksOf(member, pull, featureOf(trigger))

  /** Woran ein Ticket arbeitet: an seinem Feature und, wenn es an einen Pull Request gebunden ist, auch an dem. */
  function worksOfTicket(member: Member, { ticket, branch }: LaneTicket): Work[] {
    const own = pullsOf(member).pulls?.find((pull) => pull.branch === branch && pull.open && !pull.fork)
    const feature = featureWork(member, featureFolderOf(ticket))
    const bound = own ? pullWorks(member, { number: String(own.number) }) : []
    return [bound.find(({ key }) => key === feature.key) ?? feature, ...bound.filter(({ key }) => key !== feature.key)]
  }

  function laneRun({ run, halted }: Seen): LaneRun {
    const last = run.checkpoints.at(-1)
    const times = { since: firstAt(run), at: last?.at ?? 0 }
    if (halted) return { ...times, standing: 'halted' }
    if (!ongoing(run)) return { ...times, standing: last?.state.status === 'completed' ? 'completed' : 'left' }
    return { ...times, standing: resting.has(stampOf(run)) ? 'human' : 'working' }
  }

  /** Was an Fastlanes arbeitet und wartet, je Stück mit dem, woran es ist. */
  function parts(): { work: Work; run?: LaneRun; waiting?: number; ready?: number }[] {
    const deferred = rows.flatMap(({ member, row }) =>
      (row.deferred ?? []).flatMap(({ pull, at = 0 }) =>
        worksOfItem(member, row, pull).map((work) => ({ work, waiting: at }))
      )
    )
    const tickets = [...members.values()].flatMap((member) => [
      ...member.work.runs.flatMap((run) => worksOfTicket(member, run).map((work) => ({ work, run }))),
      ...member.work.ready.flatMap((one) => worksOfTicket(member, one).map((work) => ({ work, ready: one.since })))
    ])
    const runs = seen.flatMap((one) => worksOfRun(one).map((work) => ({ work, run: laneRun(one) })))
    return [...runs, ...deferred, ...tickets]
  }

  /** Woran gearbeitet wird oder etwas wartet, außer dem, was sicher keinen Vorrang hat. */
  function lanes(): Lane[] {
    const found = new Map<string, { work: Work; runs: LaneRun[]; waiting: number[]; ready: number[] }>()
    function at(work: Work) {
      const lane = found.get(work.key) ?? { work, runs: [], waiting: [], ready: [] }
      // Zwei Umgebungen zeigen vielleicht dasselbe Repository, und an einem Feature arbeiten mehrere Pull Requests.
      lane.work = latestOf(lane.work, work)
      found.set(work.key, lane)
      return lane
    }
    for (const { work, run, waiting, ready } of parts()) {
      const lane = at(work)
      if (run) lane.runs.push(run)
      if (waiting !== undefined) lane.waiting.push(waiting)
      if (ready !== undefined) lane.ready.push(ready)
    }
    return [...found.values()]
      .filter(({ work }) => work.marked !== false)
      .map(({ work, ...facts }) => ({ ...work, ...facts }))
  }

  function readTickets(member: Member): void {
    const { page, tickets } = member.place
    member.work = (page() && tickets?.read()) || NO_WORK
  }

  /** Liest Laufjournal und Stapel neu; falsch, wenn eines gerade nicht lesbar ist: Dann gilt der alte Stand. */
  function read(): boolean {
    const journal = data.runs.read()
    const triggers = data.triggers.read()
    if ('reason' in journal || 'reason' in triggers) return false
    for (const member of members.values()) readTickets(member)
    const open = [...members.values()].filter(isOpen)
    seen = open.flatMap((member) => {
      const { environment } = member.place
      const all = (journal.value?.runs ?? []).flatMap((entry) => (entry.environment === environment ? [entry.run] : []))
      const some = all.some((run) => haltOf(run))
      const halted = (run: WorkflowRun) => some && [run, ...descendants(run.runId, all)].some((one) => haltOf(one))
      return all.filter((run) => run.unattended && !caller(run)).map((run) => ({ member, run, halted: halted(run) }))
    })
    const active = (triggers.value?.entries ?? []).filter(({ status }) => status === 'active')
    rows = open.flatMap((member) =>
      active.filter((row) => row.environment === member.place.environment).map((row) => ({ member, row }))
    )
    return true
  }

  /** Jede Arbeit, deren Feature zählt, mit ihrer Umgebung. */
  function featureWorks(): { member: Member; feature?: string | undefined }[] {
    const of = (member: Member, works: Work[]) => works.map(({ feature }) => ({ member, feature }))
    return [
      ...rows.flatMap(({ member, row }) => [
        { member, feature: featureOf(row.trigger) },
        ...(row.deferred ?? []).flatMap(({ pull }) => of(member, worksOfItem(member, row, pull)))
      ]),
      // An einem beendeten Lauf hängt vielleicht noch die Lücke bis zum nächsten: Er zählt, bis sein Feature keinen Vorrang hat.
      ...seen.flatMap((one) =>
        of(
          one.member,
          worksOfRun(one).filter(({ marked }) => ongoing(one.run) || marked !== false)
        )
      ),
      ...[...members.values()].flatMap((member) =>
        [...member.work.runs, ...member.work.ready].flatMap((one) => of(member, worksOfTicket(member, one)))
      )
    ]
  }

  async function readFeatures() {
    const asks = new Map<string, () => Promise<boolean | undefined> | undefined>()
    for (const { member, feature } of featureWorks())
      if (feature !== undefined) asks.set(featureKey(member, feature), () => member.place.feature?.(feature))
    for (const [key, ask] of asks) {
      const marked = await ask()?.catch(() => undefined)
      asked.add(key)
      if (marked !== undefined) features.set(key, marked)
    }
  }

  async function readResting() {
    const found = new Set<string>()
    for (const one of seen) {
      const { member, run, halted } = one
      const works = worksOfRun(one)
      if (halted || !ongoing(run) || (works.length && works.every(({ marked }) => marked === false))) continue
      if (await member.controls?.halts.resting(run.runId).catch(() => false)) found.add(stampOf(run))
    }
    resting = found
  }

  return {
    /** Eine Umgebung, auch wieder nach dem Schließen; ihr Laufmonitor kommt mit `attach`. */
    join(place: Place): Member {
      const member: Member = { place, since: now(), looked: false, work: NO_WORK }
      members.set(place.environment, member)
      return member
    },
    read,
    /** Sieht alles neu durch. Das letzte Lesen läuft ohne Unterbrechung: Was unterdessen startete, fehlt nicht. */
    async look(): Promise<boolean> {
      if (!read()) return false
      const all = [...members.values()].filter(({ place }) => place.page())
      await readFeatures()
      await readResting()
      if (!read()) return false
      for (const member of all) member.looked = true
      return true
    },
    /** Ein Lauf, der eben im Journal steht. */
    add: (member: Member, run: WorkflowRun) => void seen.push({ member, run, halted: false }),
    seen: (): readonly Seen[] => seen,
    readTickets,
    /** Die Tickets im Halt, über alle offenen Umgebungen. */
    haltedTickets: () =>
      [...members.values()].flatMap((member) =>
        member.work.runs.filter(({ standing }) => standing === 'halted').map((run) => ({ member, run }))
      ),
    members: (): readonly Member[] => [...members.values()],
    /** Ob feststeht, woran das Ticket arbeitet und ob das Vorrang hat. */
    knows: (member: Member, { ticket }: LaneTicket) =>
      member.looked && asked.has(featureKey(member, featureFolderOf(ticket))),
    worksOfTicket,
    rows: () => rows,
    /** Der Lauf arbeitet nicht, sondern wartet auf einen Menschen; gefragt wird nur an einer Fastlane. */
    awaitsHuman: (run: WorkflowRun) => resting.has(stampOf(run)),
    lanes,
    keyOf,
    worksOfRun,
    worksOfItem
  }
}
