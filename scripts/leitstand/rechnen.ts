/** Rechnet aus den gelesenen Laufdateien, wo das Vorhaben steht: Stufen, Fortschritt, Fragen und Auffälliges. Ohne Node. */
import { maskText } from '../../src/shared/util/mask-secrets.ts'
import { findingsOf, findingWarnings, holding, severe } from './befunde.ts'
import { STAGES, type Stage, type Status, TEXT } from './beschriftung.ts'
import { misnamedInRun } from './feldnamen.ts'
import { type QuestionView, questionsOf } from './fragen.ts'
import type { Department, DepartmentFile, Finding, Pack, Run, Strand } from './schema.ts'
import { grouped, joined } from './vereinen.ts'

const HOUR = 3_600_000
const STALE_HOURS = 2
const MAX_UNREVIEWED = 4
const MOST_STUCK = 3
const RELEASES = ['product', 'ux', 'architecture'] as const

const sameCommit = (a?: string | null, b?: string | null): boolean => !!a && !!b && (a.startsWith(b) || b.startsWith(a))

type WithFile = Extract<Department, DepartmentFile>
const readable = (department: Department): department is WithFile => department.problem === undefined

/** Alle Pakete, jedes aus den Teilen, die die Dateien dazu liefern. */
const packsOf = (run: Run, files: readonly WithFile[]): Pack[] =>
  [...grouped([...run.packages, ...files.flatMap((file) => file.packages)], ({ id }) => id).values()].map(joined)

const isApproved = ({ review, commit }: Pack): boolean =>
  review?.verdict === 'frei' && sameCommit(review.commit, commit)
const isReleased = ({ release, commit }: Pack): boolean =>
  sameCommit(release?.commit, commit) && RELEASES.every((who) => release?.[who] === 'frei')

/** Die Stufe rechnet sich aus Belegen; ein Urteil gilt nur für den Commit, zu dem es gefällt wurde. */
function stageOf(pack: Pack, blocked: boolean): Stage {
  if (!pack.commit) return pack.started ? 'im Bau' : 'geplant'
  if (blocked || !isApproved(pack)) return 'gebaut'
  if (!isReleased(pack)) return 'geprüft'
  return sameCommit(pack.delivered, pack.commit) ? 'übertragen' : 'freigegeben'
}

const outdated = (judged: { commit: string } | null | undefined, commit: Pack['commit']): boolean =>
  !!judged && !!commit && !sameCommit(judged.commit, commit)

/** Was das Paket aufhält, als Satz; leer, wenn nichts. `finding` schreibt einen offenen Befund. */
function holdOf(pack: Pack, blocking: readonly Finding[], finding: (one: Finding) => string): string {
  const { holds, releases } = TEXT
  if (blocking.length) return blocking.map(finding).join('; ')
  if (outdated(pack.review, pack.commit)) return holds.review
  if (pack.review?.verdict === 'hält') return holds.refused
  if (outdated(pack.release, pack.commit)) return holds.release
  const no = RELEASES.filter((who) => pack.release?.[who] === 'nicht frei')
  return no.length ? holds.notReleased(no.map((who) => releases[who]).join(', ')) : ''
}

interface PackView extends Pack {
  stage: Stage
  hold: string
  /** Dasselbe für den Bericht, ohne Kürzel. */
  holdPrinted: string
}

function packagesOf(
  run: Run,
  files: readonly WithFile[],
  findings: readonly Finding[],
  titles: ReadonlyMap<string, string>
): PackView[] {
  const { holds } = TEXT
  const owner = (one: Finding): string => titles.get(one.owner ?? '') ?? one.owner ?? holds.unowned
  const short = (one: Finding): string => holds.finding(one.title ?? one.id, one.severity ?? '', owner(one))
  const printed = (one: Finding): string => holds.printed(one.title ?? one.id, one.severity ?? '', owner(one))
  const held = grouped(findings.filter(holding), (one) => one.package)
  return packsOf(run, files).map((pack) => {
    const blocking = held.get(pack.id) ?? []
    return {
      ...pack,
      stage: stageOf(pack, blocking.length > 0),
      hold: holdOf(pack, blocking, short),
      holdPrinted: holdOf(pack, blocking, printed)
    }
  })
}

/** Etwas Auffälliges; `printed` ist der Satz für den Bericht und fehlt, wenn es nur angeht, wer den Leitstand pflegt. */
interface Warning {
  text: string
  printed?: string
}

/** Wie weit ein Stand-Branch hinter dem Haupt-Branch liegt. */
export interface Distance {
  stand: string
  main: string
  /** `undefined`: Git kennt einen der beiden nicht. */
  commits: number | undefined
  /** Der Strang, dem dieser Stand allein gehört. */
  strand?: string | undefined
}

interface Situation {
  run: Run
  departments: readonly Department[]
  found: ReturnType<typeof findingsOf>
  packages: readonly PackView[]
  questions: ReturnType<typeof questionsOf>
  lost: readonly string[]
  now: number
  behind: readonly Distance[]
  shallow: boolean
}

const isStale = (run: Run, updated: string | null | undefined, now: number): boolean =>
  !(Date.parse(updated ?? '') >= now - (run.staleHours ?? STALE_HOURS) * HOUR)
const same = (text: string): Warning => ({ text, printed: text })

function departmentWarnings({ run, departments, now }: Situation): Warning[] {
  const files = departments.filter(readable)
  // Wer auf Wunsch des Nutzers anhält, schweigt mit Recht, bis das Tempo wieder „weiter“ heißt.
  const mayRest = ({ state }: WithFile): boolean =>
    state === 'fertig' || (state === 'angehalten' && run.pace !== 'weiter')
  const silent = files.filter((one) => !mayRest(one) && one.updated && isStale(run, one.updated, now))
  const hours = (updated: string | null | undefined): number => Math.floor((now - Date.parse(updated ?? '')) / HOUR)
  return [
    ...departments
      .filter((one) => !readable(one))
      .map(({ title, problem }) => ({ text: `${title}: ${problem ?? ''}`, printed: `${title}: ${TEXT.print.unread}` })),
    ...files.flatMap(({ title, warnings = [] }) => warnings.map((warning) => ({ text: `${title}: ${warning}` }))),
    ...silent.map((one) => same(`${one.title}: ${TEXT.warnings.silent(hours(one.updated))}`))
  ]
}

/** Was dem Stand aus dem Haupt-Branch fehlt; kennt Git einen Branch nicht, ist das keine Null. */
const behindWarnings = (behind: readonly Distance[]): Warning[] =>
  behind.flatMap(({ stand, main, commits, strand }): Warning[] => {
    const { behind: moved, behindPrinted, unknownBranch } = TEXT.warnings
    if (commits === undefined) return [{ text: unknownBranch(stand, main) }]
    return commits ? [{ text: moved(commits, strand), printed: behindPrinted(commits, strand) }] : []
  })

/** Antworten, die noch nicht überall stehen, und solche, die einer anderen Frage galten. */
function answerWarnings({ relay, borrowed }: Situation['questions']): Warning[] {
  const { relay: tell, borrowed: hint, borrowedPrinted } = TEXT.warnings
  return [
    ...borrowed.map(({ id, text, from }) => ({ text: hint(id, from), printed: borrowedPrinted(text) })),
    ...relay.map(({ id, to }) => ({ text: tell(id, to.join(', ')) }))
  ]
}

function warningsOf(situation: Situation): Warning[] {
  const { run, departments, found, packages, questions, lost, now, behind, shallow } = situation
  const { summary, clash, waiting, waitingPrinted } = TEXT.warnings
  const idsOf = (items: readonly { id: string }[]) => new Set(items.map(({ id }) => id))
  const { length: unreviewed } = packages.filter(
    (p) => p.stage === 'gebaut' && !(p.review?.verdict && !outdated(p.review, p.commit))
  )
  return [
    ...misnamedInRun(run).map((text) => ({ text })),
    ...departmentWarnings(situation),
    ...(isStale(run, run.summary?.updated, now) ? [{ text: summary }] : []),
    ...questions.clashes.map((id) => ({ text: clash(id) })),
    ...answerWarnings(questions),
    ...findingWarnings(found, idsOf(departments), idsOf(packages)),
    ...(unreviewed > (run.maxUnreviewed ?? MAX_UNREVIEWED)
      ? [{ text: waiting(unreviewed), printed: waitingPrinted(unreviewed) }]
      : []),
    ...behindWarnings(behind),
    ...(shallow ? [{ text: TEXT.warnings.shallow }] : []),
    ...lost.map((text) => ({ text }))
  ]
}

/** Zahlen in Tickets; `built` enthält die belegten, `proven` die im Hauptprojekt. */
export interface Tally {
  total: number
  built: number
  proven: number
  delivered: number
}
type Milestone = Strand['milestones'][number]
export interface MilestoneView extends Tally {
  title: string
}
export interface StrandView extends Tally {
  title: string
  benefit?: string | null | undefined
  metrics?: Strand['metrics']
  milestones: MilestoneView[]
}

const sums = (parts: readonly Tally[]): Tally => {
  const sum = (key: keyof Tally): number => parts.reduce((all, part) => all + part[key], 0)
  return { total: sum('total'), built: sum('built'), proven: sum('proven'), delivered: sum('delivered') }
}

/** Zu welchem Meilenstein ein Eintrag aus `progress` gehört: seine Kennung, seine Nummer am Ende („M2“), sonst sein Platz. */
function milestoneAt(key: string, place: number, milestones: readonly Milestone[]): number {
  const byId = milestones.findIndex(({ id }) => id === key)
  if (byId >= 0) return byId
  const number = /(\d+)$/.exec(key)?.[1]
  return number === undefined ? place : Number(number) - 1
}

/** Die Zahlen, die der Fachbereich eines Strangs selbst meldet; sie gehen von Hand gesetzten in `lauf.json` vor. */
function reported(strand: Strand, departments: readonly Department[]) {
  const own = departments.filter(readable).find(({ id }) => id === strand.id)
  const entries = Object.entries(own?.progress ?? {})
  const placed = entries.map(([key, counts], place) => ({
    key,
    counts,
    at: milestoneAt(key, place, strand.milestones)
  }))
  return {
    of: new Map(placed.map(({ at, counts }) => [at, counts])),
    lost: placed
      .filter(({ at }) => !strand.milestones[at])
      .map(({ key }) => `${own?.title ?? ''}: ${TEXT.warnings.progress(key)}`)
  }
}

type Counts = Partial<Pick<Milestone, 'built' | 'proven' | 'delivered'>>

/** Wer seine Tickets nennt, dessen Zahlen sind gezählt; sie gehen dem vor, was der Fachbereich meldet. */
function milestoneView(one: Milestone | Strand, more: Counts = {}): MilestoneView {
  const total = one.total ?? one.tickets?.length ?? 0
  const [first, second] = one.tickets?.length ? [one, more] : [more, one]
  const capped = (key: keyof Counts): number => Math.min(first[key] ?? second[key] ?? 0, total)
  const delivered = capped('delivered')
  const proven = Math.max(capped('proven'), delivered)
  return { title: one.title, total, built: Math.max(capped('built'), proven), proven, delivered }
}

function progressOf(run: Run, departments: readonly Department[]) {
  const read = run.strands.map((strand) => ({ strand, own: reported(strand, departments) }))
  const strands = read.map(({ strand, own }): StrandView => {
    const milestones = strand.milestones.map((one, at) => milestoneView(one, own.of.get(at)))
    const whole = strand.tickets?.length || !milestones.length ? milestoneView(strand) : sums(milestones)
    return { ...whole, title: strand.title, benefit: strand.benefit, metrics: strand.metrics, milestones }
  })
  return { progress: { strands, ...sums(strands) }, lost: read.flatMap(({ own }) => own.lost) }
}

/** Ein Wort für den Zustand: Wartet etwas nur auf den Nutzer, geht das vor, dann sein Halt. */
function statusOf({ pace }: Run, questions: readonly QuestionView[], findings: readonly Finding[]): Status {
  if (questions.some(({ blocks }) => blocks)) return 'Braucht dich'
  if (pace === 'anhalten') return 'Angehalten'
  return findings.some(({ severity }) => severity === 'P0') ? 'Hakt' : 'Läuft'
}

/** Was der Art-Director unter „Wo es hakt“ schreibt. Schweigt er, stehen dort die schweren Befunde, die schwersten zuerst. */
function stuckOf(run: Run, findings: readonly Finding[]): string[] {
  if (run.summary?.stuck.length) return run.summary.stuck
  const heavy = findings.filter(severe).toSorted((a, b) => (a.severity ?? '').localeCompare(b.severity ?? ''))
  const named = heavy.slice(0, MOST_STUCK).map(({ id, title }) => title || id)
  return heavy.length > named.length ? [...named, TEXT.warnings.moreStuck(heavy.length - named.length)] : named
}

/** Zugangsdaten verlassen die Laufdateien nicht, egal wer sie hineingeschrieben hat. */
function safe<T>(value: T): T {
  if (typeof value === 'string') return maskText(value) as T
  if (Array.isArray(value)) return value.map(safe) as T
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, safe(part)])) as T
}

/** Die Sätze ganz oben. Schweigt der Art-Director, steht dort, was sich aus dem Übrigen ergibt. */
function summaryOf(run: Run, questions: readonly QuestionView[], findings: readonly Finding[], now: number) {
  const { headline, where = [], updated } = run.summary ?? {}
  return {
    headline: headline || run.goal || run.title,
    where,
    stuck: stuckOf(run, findings),
    status: statusOf(run, questions, findings),
    /** Nur wenn sie zu alt ist: von wann die Sätze stammen. */
    outdated: isStale(run, updated, now) ? (updated ?? '') : ''
  }
}

const departmentView = (one: Department) => ({
  title: one.title,
  problem: one.problem,
  ...(readable(one) && { state: one.state, doing: one.doing, updated: one.updated, session: one.session })
})

interface Around {
  now?: number
  behind?: readonly Distance[]
  shallow?: boolean
}

/** Der ganze Stand aus der Laufdatei und den gelesenen Fachbereichen. */
export function overview(
  run: Run,
  departments: readonly Department[],
  { now = Date.now(), behind = [], shallow = false }: Around = {}
) {
  const files = departments.filter(readable)
  const found = findingsOf(run, files)
  const { findings } = found
  const packages = packagesOf(run, files, findings, new Map(departments.map(({ id, title }) => [id, title])))
  const questions = questionsOf(run, files)
  const { progress, lost } = progressOf(run, departments)
  const warnings = warningsOf({ run, departments, found, packages, questions, lost, now, behind, shallow })
  return safe({
    title: run.title,
    goal: run.goal ?? '',
    page: run.page ?? '',
    summary: summaryOf(run, questions.open, findings, now),
    progress,
    cost: run.cost,
    recent: run.recent,
    updated: new Date(now).toISOString(),
    counts: STAGES.map((stage) => ({ stage, count: packages.filter((pack) => pack.stage === stage).length })),
    packages,
    questions: questions.open,
    relay: questions.relay,
    pace: run.pace,
    departments: departments.map(departmentView),
    findings,
    warnings: warnings.map(({ text }) => text),
    /** Was davon auch jemanden angeht, der nur den Bericht liest. */
    warningsPrinted: warnings.flatMap(({ printed }) => printed ?? [])
  })
}
export type Overview = ReturnType<typeof overview>
