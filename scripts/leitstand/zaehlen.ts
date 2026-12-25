/**
 * Rechnet die Zahlen der Stränge und Meilensteine aus ihren Tickets, wie sie auf dem Stand-Branch stehen. Gebaut heißt: Die
 * Stufe ist `build`, ein Paket nennt den Merge, oder ein Merge auf dem Stand-Branch beginnt mit dem Ticket. Belegt heißt
 * `verify` oder geschlossen, übertragen heißt im Haupt-Branch geschlossen. Was kein Ticket nennt, behält seine Zahlen;
 * was sich nicht belegen lässt, fehlt. Ein Ticket heißt hier `bereich/07`, und nur wo die Laufdateien zwei Dateien zu einer
 * Nummer nennen, `bereich/07-titel`.
 */
import { isDone, openBlockers } from '../../src/shared/workflow/board.ts'
import {
  featureInfo,
  legacyField,
  readTicket,
  splitBlockerId,
  ticketLocation
} from '../../src/shared/workflow/markdown.ts'
import type { Ticket } from '../../src/shared/workflow/model.ts'
import { TEXT } from './beschriftung.ts'
import type { Repository } from './git.ts'
import type { Department, Pack, Run, Strand } from './schema.ts'

const FOLDER = '.scratch'

interface Name {
  id: string
  /** Der Dateiname, wenn die Laufdatei ihn nennt; nötig, wo zwei Tickets eines Bereichs dieselbe Nummer tragen. */
  file?: string
}

/** `bereich/7` und `bereich/07` sind dasselbe Ticket, `bereich/07-titel` nennt dazu die Datei; ohne Bereich ist es keines. */
function nameOf(text: string): Name | undefined {
  const { feature, number: rest } = splitBlockerId(text.trim().replace(/\.md$/, ''))
  const number = /^(\d+)(?:-.+)?$/.exec(rest)?.[1]
  if (!feature || !number || !/^[\w.-]+$/.test(feature)) return undefined
  const id = `${feature}/${number.padStart(2, '0')}`
  return rest === number ? { id } : { id, file: `${rest}.md` }
}
export const ticketId = (text: string): string | undefined => nameOf(text)?.id
/** Der Name, unter dem ein Ticket zählt; was kein Ticket ist, behält seinen Text. */
type KeyOf = (text: string) => string
/** Nennen Einträge zu einer Nummer mehrere Dateien, sind es mehrere Tickets, und jedes zählt unter seinem Dateinamen. */
function keysOf(texts: readonly string[]): { keyOf: KeyOf; fileOf: (key: string) => string | undefined } {
  const files = new Map<string, Set<string>>()
  for (const { id, file } of texts.flatMap((text) => nameOf(text) ?? []))
    if (file) files.set(id, (files.get(id) ?? new Set()).add(file))
  return {
    keyOf(text) {
      const name = nameOf(text)
      if (!name) return text
      const shared = (files.get(name.id)?.size ?? 0) > 1
      return shared && name.file ? `${splitBlockerId(name.id).feature}/${name.file.replace(/\.md$/, '')}` : name.id
    },
    fileOf(key) {
      const { id = key, file } = nameOf(key) ?? {}
      const [only, ...more] = files.get(id) ?? []
      return file ?? (more.length ? undefined : only)
    }
  }
}
const idOf = ({ feature, number }: Pick<Ticket, 'feature' | 'number'>): string => `${feature}/${number}`

/** Alles, was die Stränge an Tickets nennen. */
const namedIn = ({ strands }: Run): string[] =>
  strands.flatMap(({ tickets, milestones }) => [...(tickets ?? []), ...milestones.flatMap((one) => one.tickets ?? [])])

const BRANCH = /^Merge (?:remote-tracking )?branch '([^']+)'|^Merge pull request #\d+ from (\S+)/
function mergedName(subject: string): string {
  const branch = BRANCH.exec(subject)
  return branch ? (branch[1] ?? branch[2] ?? '') : (/^[\w./-]+/.exec(subject)?.[0] ?? '')
}
/** Das Ticket, mit dem der Betreff eines Merges beginnt oder das der gemergte Branch im Namen trägt (`pr-12/kasse-04`). */
export function mergedTicket(subject: string): string | undefined {
  const parts = /(?:^|\/)([\w.-]+)[/-](\d+)$/.exec(mergedName(subject))
  return parts ? ticketId(`${parts[1]}/${parts[2]}`) : undefined
}

const PULL_REQUEST = /^Merge pull request #(\d+) |\(#(\d+)\)$/
const pullRequestsIn = (subjects: readonly string[]): Set<string> =>
  new Set(
    subjects.flatMap((subject) => {
      const found = PULL_REQUEST.exec(subject)
      return found ? [found[1] ?? found[2] ?? ''] : []
    })
  )

/** Ein Branch, wie `zaehlen` ihn liest; jede Datei und jede Liste höchstens einmal. */
interface Branch {
  /** `undefined` auch dann, wenn mehrere Dateien infrage kommen. */
  ticket(id: string): Ticket | undefined
  files(id: string): string[]
  /** Der Titel des Bereichs aus seiner `spec.md`, sonst aus dem Namen des Ordners. */
  areaTitle(area: string): string
  isMerged(id: string): boolean
  hasPullRequest(number: string): boolean
}

function once<T>(read: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>()
  return (key) => {
    if (!known.has(key)) known.set(key, read(key))
    return known.get(key) as T
  }
}

type FileOf = ReturnType<typeof keysOf>['fileOf']
function branchOf(repository: Repository, ref: string, main: string, fileOf: FileOf): Branch {
  const listed = once((area) => repository.files(ref, `${FOLDER}/${area}/issues`))
  const filesOf = (key: string): string[] => {
    const { feature = '', number } = splitBlockerId(ticketId(key) ?? key)
    const file = fileOf(key)
    return listed(feature).filter((path) => {
      const at = ticketLocation(path)
      return at?.number === number && (!file || at.file === file)
    })
  }
  const merged = once(() => {
    const subjects = repository.merges(ref)
    // Bei doppelter Nummer zählt der ganze Name: `kasse/04-bon gemergt`.
    const names = subjects.map((subject) => mergedName(subject).split('/').slice(-2).join('/'))
    return new Set([...subjects.flatMap((subject) => mergedTicket(subject) ?? []), ...names])
  })
  /** Der volle Name eines Tickets, `kasse/04-bon`, wenn feststeht, welche Datei gemeint ist. */
  const fullName = (id: string): string | undefined => {
    const [path = '', ...others] = filesOf(id)
    const file = fileOf(id) ?? (others.length ? undefined : ticketLocation(path)?.file)
    return file && `${splitBlockerId(ticketId(id) ?? id).feature}/${file.replace(/\.md$/, '')}`
  }
  const arrived = once(() => pullRequestsIn(repository.arrived(ref, main)))
  return {
    ticket: once((id) => {
      const [file, ...others] = filesOf(id)
      const text = file && !others.length && repository.read(ref, file)
      return file && text ? readTicket(file as Ticket['path'], text, '') : undefined
    }),
    files: filesOf,
    areaTitle: once((area) => featureInfo(area, repository.read(ref, `${FOLDER}/${area}/spec.md`)).title),
    isMerged: (id) => merged('').has(id) || merged('').has(fullName(id) ?? id),
    hasPullRequest: (number) => arrived('').has(number)
  }
}

interface Reported {
  /** Gemergt: einzeln mit ihren Merges, oder alle, sobald das Paket seinen Commit hat. */
  merged: ReadonlySet<string>
  /** In einem begonnenen Paket; wer es begann und wer die Tickets nennt, steht oft in verschiedenen Dateien. */
  begun: ReadonlySet<string>
}

/** Was die Pakete aller Dateien über ihre Tickets melden. */
function reportedTickets(packages: readonly Pack[], keyOf: KeyOf): Reported {
  const started = new Set(packages.filter((one) => one.started).map(({ id }) => id))
  const tickets = packages.flatMap(({ id: pack, commit, tickets: all }) =>
    (all ?? []).map((ticket) => {
      const { id, merges } = typeof ticket === 'string' ? { id: ticket, merges: [] } : ticket
      return { key: keyOf(id), merged: !!commit || merges.length > 0, begun: started.has(pack) }
    })
  )
  const keys = (which: 'merged' | 'begun') => new Set(tickets.filter((one) => one[which]).map(({ key }) => key))
  return { merged: keys('merged'), begun: keys('begun') }
}

const IN_REVIEW: ReadonlySet<string> = new Set(['verify', 'closed'])
const isProven = (ticket: Ticket | undefined): boolean => !!ticket && (isDone(ticket) || IN_REVIEW.has(ticket.stage))

/** Ein Ticket des Vorhabens mit dem, was der Stand-Branch darüber belegt. */
interface Fact {
  id: string
  branch: Branch
  ticket: Ticket | undefined
  built: boolean
  /** Noch nicht gebaut, aber in einem begonnenen Paket. */
  begun: boolean
  proven: boolean
  delivered: boolean
}

interface Counts {
  total: number
  built: number
  proven: number
  delivered: number
}

const countsOf = (facts: readonly Fact[]): Counts => {
  const how = (key: 'built' | 'proven' | 'delivered'): number => facts.filter((fact) => fact[key]).length
  return { total: facts.length, built: how('built'), proven: how('proven'), delivered: how('delivered') }
}

/** Was ein Ticket noch aufhält. Im selben Stand genügt ein gebauter Blocker, von außen zählt er ab der Prüfspalte. */
function holders(ticket: Ticket, branch: Branch, built: ReadonlySet<string>): string[] {
  const known = ticket.blockedBy.flatMap((id) => {
    const { feature = ticket.feature, number } = splitBlockerId(id)
    return branch.ticket(`${feature}/${number}`) ?? []
  })
  return openBlockers(ticket, known, [])
    .filter((blocker) => !isProven(blocker.ticket) && !built.has(idOf(blocker)))
    .map(idOf)
}

/** `**Wartet auf:**` nennt Pull Requests; erfüllt ist die Zeile, sobald der Stand-Branch jeden davon enthält. */
function waitsOutside({ markdown }: Ticket, branch: Branch): boolean {
  const line = legacyField(markdown, 'Wartet auf')
  if (!line) return false
  const numbers = [...line.matchAll(/#(\d+)/g)].map(([, number]) => number ?? '')
  return !numbers.length || !numbers.every(branch.hasPullRequest)
}

const FOR_USER: ReadonlySet<string> = new Set(['ready-for-human', 'needs-info'])

/** Tickets außerhalb des Strangs, die nur der Nutzer lösen kann und an denen offene Tickets des Strangs hängen. */
function yoursOf(facts: readonly Fact[], builtOn: (branch: Branch) => ReadonlySet<string>): string[] {
  const inside = new Set(facts.flatMap(({ id }) => [id, ticketId(id)]))
  const seen = new Set<string>()
  const yours = new Set<string>()
  const queue = facts.filter(({ built }) => !built).map(({ id, branch }) => ({ id, branch }))
  for (const { id, branch } of queue) {
    const ticket = branch.ticket(id)
    if (!ticket || seen.has(id)) continue
    seen.add(id)
    if (!inside.has(id) && FOR_USER.has(ticket.status)) yours.add(id)
    queue.push(...holders(ticket, branch, builtOn(branch)).map((next) => ({ id: next, branch })))
  }
  return [...yours].toSorted()
}

function areasOf(facts: readonly Fact[]) {
  const areaOf = ({ id }: Fact): string => splitBlockerId(id).feature ?? ''
  return [...new Set(facts.map(areaOf))]
    .map((id) => {
      const own = facts.filter((fact) => areaOf(fact) === id)
      const { total, built } = countsOf(own)
      return { id, title: own[0]?.branch.areaTitle(id) ?? id, total, built }
    })
    .toSorted((a, b) => b.total - a.total || a.title.localeCompare(b.title, 'de'))
}

/** Die Zahlen eines Strangs neben dem Balken, dazu die Tickets dahinter für den, der ihn führt. */
interface StrandMetrics {
  ready: string[]
  /** Wären baubar, aber jemand baut sie schon. */
  building: string[]
  /** Baubar bis auf einen fremden Pull Request oder ein Wort des Nutzers. */
  held: string[]
  yours: string[]
  /** Fehlt, solange ein Ticket fehlt: Seine Kriterien kennt niemand. */
  criteria?: { done: number; total: number }
  /** Größter Bereich zuerst; leer, wenn es nur einen gibt. */
  areas: { id: string; title: string; total: number; built: number }[]
}

function metricsOf(facts: readonly Fact[]): StrandMetrics {
  // Blocker nennen nur die Nummer: Tragen sie mehrere Tickets, müssen alle gebaut sein.
  const builtOn = (branch: Branch): Set<string> => {
    const here = facts
      .filter((fact) => fact.branch === branch)
      .map(({ id, built }) => ({ id: ticketId(id) ?? id, built }))
    const open = new Set(here.filter(({ built }) => !built).map(({ id }) => id))
    return new Set(here.map(({ id }) => id).filter((id) => !open.has(id)))
  }
  const unblocked = facts.flatMap(({ id, ticket, branch, built, begun }) =>
    ticket && !built && !holders(ticket, branch, builtOn(branch)).length ? [{ id, ticket, branch, begun }] : []
  )
  const free = unblocked.filter(({ begun }) => !begun)
  const isReady = ({ ticket, branch }: (typeof free)[number]): boolean =>
    ticket.status === 'ready-for-agent' && !waitsOutside(ticket, branch)
  const criteria = facts.flatMap(({ ticket }) => ticket?.criteria ?? [])
  const areas = areasOf(facts)
  return {
    ready: free.filter(isReady).map(({ id }) => id),
    building: unblocked.filter(({ begun }) => begun).map(({ id }) => id),
    held: free.filter((one) => !isReady(one) && one.ticket.status !== 'claimed').map(({ id }) => id),
    yours: yoursOf(facts, builtOn),
    ...(facts.every(({ ticket }) => ticket) && {
      criteria: { done: criteria.filter(({ checked }) => checked).length, total: criteria.length }
    }),
    areas: areas.length > 1 ? areas : []
  }
}

/** Ein gezählter Teil. Tickets ohne eindeutige Datei auf dem Stand-Branch zählen mit, über sie ist aber nichts belegt. */
interface Counted {
  counts: Counts
  unknown: string[]
  /** Tickets, deren Nummer mehrfach vergeben ist, mit den Dateien. */
  ambiguous: string[]
}
export interface StrandCount {
  strand: number
  milestones: (Counted & { milestone: number })[]
  /** Nur, wenn der Strang seine Tickets selbst nennt. */
  own?: Counted & { outside: string[] }
  /** Nur, wenn für jeden Teil des Strangs die Tickets feststehen. */
  metrics?: StrandMetrics
}

type Milestone = Strand['milestones'][number]

/** Der Stand-Branch eines Meilensteins, sonst der seines Strangs, sonst der des Vorhabens. */
const standOf = (run: Run, strand: Strand, milestone?: Milestone): string =>
  milestone?.stand ?? strand.stand ?? run.stand ?? ''

/** Jeder Branch, aus dem `zaehlen` liest, mit dem Strang, dem er allein gehört. */
export function standsOf(run: Run): { stand: string; strand?: string }[] {
  const own = run.strands.flatMap((strand) =>
    [strand.stand, ...strand.milestones.map(({ stand }) => stand)].flatMap((stand) =>
      stand && stand !== run.stand ? [{ stand, strand: strand.title }] : []
    )
  )
  const first = own.filter(({ stand }, at) => own.findIndex((one) => one.stand === stand) === at)
  return [...(run.stand ? [{ stand: run.stand }] : []), ...first]
}

/** Tickets, die in mehreren Meilensteinen oder Strängen stehen, mit den Stellen: Die Summe zählt sie womöglich doppelt. */
export function repeatedTickets(run: Run): string[] {
  const { keyOf } = keysOf(namedIn(run))
  const places = new Map<string, string[]>()
  for (const [at, { id, tickets, milestones }] of run.strands.entries()) {
    const strand = `${id ?? at + 1}`
    const parts = milestones.map((one) => new Set((one.tickets ?? []).map(keyOf)))
    // Der Strang nennt seine Tickets und die seiner Meilensteine; das ist nicht doppelt.
    const rest = new Set((tickets ?? []).map(keyOf).filter((key) => !parts.some((part) => part.has(key))))
    const named = [
      ...parts.map((keys, number) => ({ keys, place: `${strand}/${number + 1}` })),
      { keys: rest, place: strand }
    ]
    for (const { keys, place } of named) for (const key of keys) places.set(key, [...(places.get(key) ?? []), place])
  }
  return [...places].flatMap(([key, where]) => (where.length > 1 ? [`${key} (${where.join(' und ')})`] : []))
}

export function countStrands(run: Run, departments: readonly Department[], repository: Repository): StrandCount[] {
  const main = run.main ?? ''
  const packages = departments.flatMap((one) => (one.problem === undefined ? one.packages : []))
  const { keyOf, fileOf } = keysOf(namedIn(run))
  const reported = reportedTickets([...run.packages, ...packages], keyOf)
  const isReported = (key: string): boolean => reported.merged.has(key) || reported.begun.has(key)
  const branch = once((ref) => branchOf(repository, ref, main, fileOf))
  const factsOf = (tickets: readonly string[], stand: string): Fact[] =>
    [...new Set(tickets.map(keyOf))].map((id) => {
      const on = branch(stand)
      const ticket = on.ticket(id)
      const inMain = branch(main).ticket(id)
      const delivered = !!inMain && (isDone(inMain) || inMain.stage === 'closed')
      const proven = isProven(ticket) || delivered
      const built = proven || ticket?.stage === 'build' || reported.merged.has(id) || on.isMerged(id)
      return { id, branch: on, ticket, built, begun: !built && reported.begun.has(id), proven, delivered }
    })
  const counted = (facts: readonly Fact[]): Counted => {
    const unread = facts.filter(({ ticket }) => !ticket).map(({ id, branch: on }) => ({ id, files: on.files(id) }))
    // Ein Merge oder Paket, das bei doppelter Nummer nur diese nennt, belegt keines der Tickets.
    const byNumber = facts.flatMap(({ id, built, branch: on }) => {
      const number = ticketId(id)
      if (built || !number || number === id) return []
      return [
        ...(on.isMerged(number) ? [TEXT.counting.mergeByNumber(id, number)] : []),
        ...(isReported(number) ? [TEXT.counting.packageByNumber(id, number)] : [])
      ]
    })
    return {
      counts: countsOf(facts),
      unknown: unread.filter(({ files }) => files.length < 2).map(({ id }) => id),
      ambiguous: [
        ...unread
          .filter(({ files }) => files.length > 1)
          .map(({ id, files }) => `${id} (${files.map((file) => ticketLocation(file)?.file).join(', ')})`),
        ...byNumber
      ]
    }
  }
  return run.strands.flatMap((strand, at) => {
    const parts = strand.milestones.map((one) => factsOf(one.tickets ?? [], standOf(run, strand, one)))
    const inMilestones = parts.flat().filter(({ id }, place, all) => all.findIndex((one) => one.id === id) === place)
    const outside = factsOf(strand.tickets ?? [], standOf(run, strand)).filter(
      ({ id }) => !inMilestones.some((one) => one.id === id)
    )
    const all = [...inMilestones, ...outside]
    if (!all.length) return []
    const complete = !!strand.tickets?.length || parts.every((facts) => facts.length)
    return [
      {
        strand: at,
        milestones: parts.flatMap((facts, milestone) => (facts.length ? [{ milestone, ...counted(facts) }] : [])),
        ...(strand.tickets?.length && { own: { ...counted(all), outside: outside.map(({ id }) => id) } }),
        ...(complete && { metrics: metricsOf(all) })
      }
    ]
  })
}
