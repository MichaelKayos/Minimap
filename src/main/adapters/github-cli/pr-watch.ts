/**
 * Der Stand der Pull Requests für die Ereignisse (workflows/71, ADR 0050) über GraphQL: Labels, Prüfungen, Reviews und
 * Herkunft kommen mit der Liste, eine Anfrage je 50 offene Pull Requests statt mehrerer je Pull Request. Titel,
 * Beschreibung und Kommentare fragt sie nicht ab.
 */
import * as v from 'valibot'
import { branchName, commitHash } from '../../../shared/git/checkout-ids'
import { labelName, type PrWatchReason } from '../../../shared/pull-request-watch'
import type { KnownPulls, PullsReply, WatchedPull } from '../../ports/pull-request-watch'

/** Eine Anfrage an `gh`, die sagt, warum sie scheitert. */
export type GitHubAsk = (args: string[]) => Promise<{ value: unknown } | { reason: PrWatchReason }>

/** Mehr Seiten zu je 50 liest ein Durchgang nicht; ein halber Stand wäre keiner. */
const PAGES = 20
const MISSING = 50

const PULL =
  'fragment pull on PullRequest{number state createdAt isDraft isCrossRepository headRefName baseRefName headRefOid ' +
  'headRepository{nameWithOwner}labels(first:100){nodes{name}}' +
  'labeled:timelineItems(last:50,itemTypes:[LABELED_EVENT]){nodes{...on LabeledEvent{createdAt label{name}}}}' +
  'assignees(first:100){totalCount nodes{login}}' +
  'reviews(last:30,states:[APPROVED,CHANGES_REQUESTED,DISMISSED]){nodes{id state commit{oid}}}' +
  'commits(last:1){nodes{commit{oid statusCheckRollup{state contexts(first:1){' +
  'checkRunCountsByState{state count}statusContextCountsByState{state count}}}}}}}'
const LIST =
  'query($owner:String!,$name:String!,$open:Boolean!,$closed:Boolean!,$openAfter:String,$closedAfter:String){' +
  'viewer{login}repository(owner:$owner,name:$name){nameWithOwner ' +
  'newest:pullRequests(first:1,orderBy:{field:CREATED_AT,direction:DESC}){nodes{number}}' +
  'open:pullRequests(states:OPEN,first:50,after:$openAfter,orderBy:{field:CREATED_AT,direction:ASC})@include(if:$open)' +
  '{pageInfo{hasNextPage endCursor}nodes{...pull}}' +
  'closed:pullRequests(states:[CLOSED,MERGED],first:20,after:$closedAfter,orderBy:{field:CREATED_AT,direction:DESC})' +
  '@include(if:$closed){pageInfo{hasNextPage endCursor}nodes{...pull}}}}'

const counts = v.nullish(v.array(v.object({ state: v.string(), count: v.number() })), [])
const rollup = v.object({
  state: v.string(),
  contexts: v.object({ checkRunCountsByState: counts, statusContextCountsByState: counts })
})
const review = v.object({ id: v.string(), state: v.string(), commit: v.nullish(v.object({ oid: v.string() })) })
const isoTime = v.pipe(v.string(), v.isoTimestamp())
const row = v.object({
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  state: v.picklist(['OPEN', 'CLOSED', 'MERGED']),
  createdAt: isoTime,
  isDraft: v.boolean(),
  isCrossRepository: v.nullish(v.boolean()),
  headRefName: v.string(),
  baseRefName: v.string(),
  headRefOid: v.string(),
  headRepository: v.nullish(v.object({ nameWithOwner: v.string() })),
  labels: v.nullable(v.object({ nodes: v.array(v.object({ name: v.string() })) })),
  labeled: v.nullish(
    v.object({ nodes: v.array(v.object({ createdAt: isoTime, label: v.object({ name: v.string() }) })) })
  ),
  assignees: v.nullish(v.object({ totalCount: v.number(), nodes: v.array(v.object({ login: v.string() })) })),
  reviews: v.nullable(v.object({ nodes: v.array(review) })),
  commits: v.object({
    nodes: v.array(v.object({ commit: v.object({ oid: v.string(), statusCheckRollup: v.nullable(rollup) }) }))
  })
})
type Row = v.InferOutput<typeof row>
const page = v.object({
  pageInfo: v.object({ hasNextPage: v.boolean(), endCursor: v.nullable(v.string()) }),
  nodes: v.array(row)
})
type Page = v.InferOutput<typeof page>
const listed = v.object({
  data: v.object({
    viewer: v.nullish(v.object({ login: v.pipe(v.string(), v.nonEmpty()) })),
    repository: v.object({
      nameWithOwner: v.string(),
      newest: v.object({ nodes: v.array(v.object({ number: v.number() })) }),
      open: v.optional(page),
      closed: v.optional(page)
    })
  })
})
const single = v.object({
  data: v.object({ repository: v.objectWithRest({ nameWithOwner: v.string() }, v.nullable(row)) })
})
const failed = v.object({ errors: v.array(v.object({ type: v.optional(v.string()) })) })

const RUNNING = new Set(['EXPECTED', 'IN_PROGRESS', 'PENDING', 'QUEUED', 'REQUESTED', 'WAITING'])

/**
 * Beendet ist erst, wenn keine Prüfung mehr läuft: Der Gesamtstand von GitHub nennt eine gescheiterte schon, während andere
 * noch laufen.
 */
function checksOf({ headRefOid, commits }: Row): WatchedPull['checks'] {
  const last = commits.nodes.at(-1)?.commit
  if (last?.oid !== headRefOid || !last.statusCheckRollup) return null
  const { state, contexts } = last.statusCheckRollup
  const all = [...contexts.checkRunCountsByState, ...contexts.statusContextCountsByState]
  if (RUNNING.has(state) || all.some((entry) => entry.count > 0 && RUNNING.has(entry.state))) return 'running'
  return state === 'SUCCESS' ? 'passed' : 'failed'
}

function verdictOf(state: string) {
  if (state === 'APPROVED') return 'approved' as const
  return state === 'CHANGES_REQUESTED' ? ('changes' as const) : null
}

function fromFork({ isCrossRepository, headRepository }: Row, repository: string) {
  return isCrossRepository !== false || headRepository?.nameWithOwner.toLowerCase() !== repository.toLowerCase()
}

/** Eine gekürzte Liste ist keine: Der Fehlende könnte der sein, der den Pull Request beansprucht. */
function assigneesOf({ assignees }: Row): WatchedPull['assignees'] {
  if (!assignees || assignees.nodes.length !== assignees.totalCount) return null
  return assignees.nodes.map(({ login }) => login)
}

const ids = v.object({ branch: branchName, base: branchName, commit: commitHash })

/** Ein Name, den Git nicht annähme, kommt nicht in ein Ereignis: Der Pull Request fehlt dann im Stand. */
function pullOf(entry: Row, repository: string): WatchedPull | undefined {
  const names = v.safeParse(ids, { branch: entry.headRefName, base: entry.baseRefName, commit: entry.headRefOid })
  if (!names.success) return undefined
  return {
    number: entry.number,
    ...names.output,
    draft: entry.isDraft,
    open: entry.state === 'OPEN',
    merged: entry.state === 'MERGED',
    fork: fromFork(entry, repository),
    labels: (entry.labels?.nodes ?? []).flatMap(({ name }) => {
      const label = v.safeParse(labelName, name)
      return label.success ? [label.output] : []
    }),
    // Die Liste beginnt mit dem ältesten: Je Label bleibt das jüngste Setzen.
    labeledAt: new Map(entry.labeled?.nodes.map(({ label, createdAt }) => [label.name, Date.parse(createdAt)])),
    checks: checksOf(entry),
    reviews: (entry.reviews?.nodes ?? []).map(({ id, state, commit }) => ({
      id,
      verdict: verdictOf(state),
      commit: commit?.oid ?? null
    })),
    assignees: assigneesOf(entry),
    createdAt: Date.parse(entry.createdAt)
  }
}

/** Ein Teil der Antwort darf fehlen (`NOT_FOUND`); die Anfragegrenze nicht. */
function refusalOf(value: unknown): PrWatchReason | undefined {
  const parsed = v.safeParse(failed, value)
  if (!parsed.success) return undefined
  if (parsed.output.errors.some(({ type }) => type === 'RATE_LIMITED')) return 'rate-limit'
  return parsed.output.errors.every(({ type }) => type === 'NOT_FOUND') ? undefined : 'unavailable'
}

async function query<T extends v.GenericSchema>(ask: GitHubAsk, schema: T, text: string, fields: string[]) {
  const reply = await ask(['api', 'graphql', '--hostname', 'github.com', ...fields, '-f', 'query=' + text])
  if ('reason' in reply) return reply
  const reason = refusalOf(reply.value)
  if (reason) return { reason }
  const parsed = v.safeParse(schema, reply.value)
  return parsed.success ? { value: parsed.output } : { reason: 'unavailable' as const }
}

/** Wo die nächste Seite beginnt; ohne Cursor ist die Liste zu Ende. */
interface Progress {
  open: { after?: string } | undefined
  closed: { after?: string } | undefined
}

function next(part: Page | undefined, wanted: boolean): Progress['open'] {
  const cursor = part?.pageInfo.endCursor
  return part?.pageInfo.hasNextPage && cursor && wanted ? { after: cursor } : undefined
}

function variables(owned: string[], { open, closed }: Progress) {
  return [
    ...owned,
    ...['-F', 'open=' + !!open, '-F', 'closed=' + !!closed],
    ...(open?.after ? ['-f', 'openAfter=' + open.after] : []),
    ...(closed?.after ? ['-f', 'closedAfter=' + closed.after] : [])
  ]
}

/** Legt die Zeilen einer Antwort ab und sagt, welche Seiten noch fehlen; geschlossene nur bis zur bekannten Nummer. */
function collect(rows: Map<number, Row>, highest: number, open?: Page, closed?: Page): Progress {
  const past = closed?.nodes ?? []
  for (const entry of [...(open?.nodes ?? []), ...past]) rows.set(entry.number, entry)
  return { open: next(open, true), closed: next(closed, (past.at(-1)?.number ?? 0) > highest) }
}

/** Alle offenen und, mit einem vorigen Stand, die geschlossenen mit einer höheren Nummer als der bekannten. */
async function lists(ask: GitHubAsk, owned: string[], known: KnownPulls | undefined) {
  const rows = new Map<number, Row>()
  let progress: Progress = { open: {}, closed: known && {} }
  for (let count = 0; count < PAGES; count++) {
    const reply = await query(ask, listed, LIST + PULL, variables(owned, progress))
    if ('reason' in reply) return reply
    const { repository, viewer } = reply.value.data
    const { open, closed, newest, nameWithOwner } = repository
    const seen = known?.highest ?? newest.nodes[0]?.number ?? 0
    progress = collect(rows, seen, open, closed)
    // Die höchste Nummer aus der Liste selbst: Einen Pull Request, der noch fehlt, bringt so das nächste Lesen.
    if (!progress.open && !progress.closed) {
      const highest = Math.max(seen, ...rows.keys())
      return { value: { rows, highest, name: nameWithOwner, login: viewer?.login ?? null } }
    }
  }
  return { reason: 'unavailable' as const }
}

/** Was offen war und nicht mehr in der Liste steht, einzeln nach seiner Nummer, zusammen in einer Anfrage. */
async function missing(ask: GitHubAsk, owned: string[], rows: Map<number, Row>, open: readonly number[]) {
  const gone = open.filter((number) => !rows.has(number))
  for (let start = 0; start < gone.length; start += MISSING) {
    const fields = gone.slice(start, start + MISSING).map((n) => `p${n}:pullRequest(number:${n}){...pull}`)
    const text =
      'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){nameWithOwner ' + fields.join(' ') + '}}'
    const reply = await query(ask, single, text + PULL, owned)
    if ('reason' in reply) return reply
    for (const entry of Object.values(reply.value.data.repository))
      if (entry && typeof entry === 'object') rows.set(entry.number, entry)
  }
  return undefined
}

export async function readPulls(ask: GitHubAsk, repository: string, known?: KnownPulls): Promise<PullsReply> {
  const [owner = '', name = ''] = repository.split('/')
  const owned = ['-f', 'owner=' + owner, '-f', 'name=' + name]
  const found = await lists(ask, owned, known)
  if ('reason' in found) return found
  const { rows, highest, name: current, login } = found.value
  const problem = await missing(ask, owned, rows, known?.open ?? [])
  if (problem) return problem
  const pulls = [...rows.values()].flatMap((entry) => pullOf(entry, current) ?? []).sort((a, b) => a.number - b.number)
  return { value: { repository, highest, login, pulls } }
}
