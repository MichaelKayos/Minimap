/**
 * Aus dem vorigen und dem neu gelesenen Stand der Pull Requests werden Ereignisse (workflows/71, ADR 0050), ohne Uhr und
 * Ablage. Ohne vorigen Stand meldet der Vergleich nichts, er merkt sich nur. Ein geschlossener Pull Request wird ein
 * letztes Mal verglichen und fällt dann heraus; einer aus einem Fork kommt nie hinein.
 */
import * as v from 'valibot'
import { branchName, commitHash } from '../../shared/git/checkout-ids'
import { hasLabel, labelKey } from '../../shared/pr-labels'
import { CHECK_RESULTS, labelName, pullRequestNumber, REVIEW_VERDICTS } from '../../shared/pull-request-watch'
import type { PullsRead, WatchedPull } from '../ports/pull-request-watch'

const stored = v.object({
  branch: branchName,
  base: branchName,
  commit: commitHash,
  draft: v.boolean(),
  labels: v.array(labelName),
  checks: v.nullable(v.picklist(['running', ...CHECK_RESULTS])),
  reviews: v.array(v.string()),
  /** Wann welches Label zuletzt gesetzt wurde; ein Stand von früher nennt es nicht, und dann meldet es nichts. */
  labeledAt: v.fallback(v.optional(v.array(v.tuple([v.string(), v.number()]))), undefined)
})
type Stored = v.InferOutput<typeof stored>

/** `null`: Der Pull Request ist bekannt, sein Stand nicht lesbar. Er gilt dann nicht als neu. */
const stateSchema = v.object({
  repository: v.pipe(v.string(), v.nonEmpty()),
  at: v.number(),
  highest: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  pulls: v.record(v.pipe(v.string(), v.regex(/^[1-9][0-9]*$/)), v.fallback(v.nullable(stored), null)),
  /** Wann zuletzt alte Ansprüche aufgeräumt wurden (workflows/85). */
  tidied: v.fallback(v.optional(v.number()), undefined)
})
export type WatchedState = v.InferOutput<typeof stateSchema>

interface PullIds {
  number: v.InferOutput<typeof pullRequestNumber>
  branch: WatchedPull['branch']
  base: WatchedPull['base']
  commit: WatchedPull['commit']
}
export type PullChange =
  | { kind: 'opened' | 'ready-for-review' | 'merged'; pull: PullIds }
  | { kind: 'label-added'; pull: PullIds; label: WatchedPull['labels'][number] }
  | { kind: 'checks-finished'; pull: PullIds; result: (typeof CHECK_RESULTS)[number] }
  | { kind: 'review-submitted'; pull: PullIds; verdict: (typeof REVIEW_VERDICTS)[number] }

/** Der gespeicherte Stand; ein unlesbarer zählt als keiner. */
export function readWatchedState(value: unknown): WatchedState | undefined {
  const parsed = v.safeParse(stateSchema, value)
  return parsed.success ? parsed.output : undefined
}

type Times = ReadonlyMap<string, number>
/** Je Label unter seinem Schlüssel, damit eine andere Schreibweise kein neues Label ist. */
const timesOf = (times: Iterable<readonly [string, number]> = []) =>
  new Map([...times].map(([label, at]) => [labelKey(label), at]))

/** Ob GitHub ein späteres Setzen nennt als der vorige Stand; ohne beide Zeiten nicht. */
const setAgain = (known: Times, latest: Times, label: string) =>
  (latest.get(labelKey(label)) ?? 0) > (known.get(labelKey(label)) ?? Infinity)

/**
 * Die Zeiten für den nächsten Vergleich. Eine fehlende oder ältere überschreibt keine bekannte. Nennt GitHub ein neues
 * Label noch mit seiner alten Zeit, bleibt diese weg: Sonst meldete die nachgereichte dasselbe Setzen ein zweites Mal.
 */
function labelTimes(before: Stored | undefined, now: WatchedPull): [string, number][] {
  const times = timesOf(before?.labeledAt)
  const latest = timesOf(now.labeledAt)
  const added = now.labels.filter((label) => before && !hasLabel(before.labels, label)).map(labelKey)
  const late = added.filter((label) => times.has(label) && !setAgain(times, latest, label))
  for (const [label, at] of latest) if (at > (times.get(label) ?? -1)) times.set(label, at)
  for (const label of late) times.delete(label)
  return [...times]
}

function remembered(before: Stored | undefined, now: WatchedPull): Stored {
  const { branch, base, commit, draft, labels, checks, reviews } = now
  const labeledAt = labelTimes(before, now)
  return { branch, base, commit, draft, labels, checks, reviews: reviews.map(({ id }) => id), labeledAt }
}

function checksChange(pull: PullIds, before: Stored | undefined, { commit, checks }: WatchedPull): PullChange[] {
  if (!checks || checks === 'running') return []
  const same = before?.commit === commit && before.checks === checks
  return same ? [] : [{ kind: 'checks-finished', pull, result: checks }]
}

function reviewChanges(pull: PullIds, before: Stored | undefined, { reviews }: WatchedPull): PullChange[] {
  const known = new Set(before?.reviews)
  return reviews.flatMap(({ id, verdict }) =>
    verdict && !known.has(id) ? [{ kind: 'review-submitted' as const, pull, verdict }] : []
  )
}

/** Was sich an einem Pull Request geändert hat; ohne `before` ist er neu. */
function changesOf(before: Stored | undefined, now: WatchedPull): PullChange[] {
  const { branch, base, commit } = now
  const pull = { number: v.parse(pullRequestNumber, String(now.number)), branch, base, commit }
  const times = timesOf(before?.labeledAt)
  const latest = timesOf(now.labeledAt)
  const added = now.labels.filter((label) => !hasLabel(before?.labels ?? [], label) || setAgain(times, latest, label))
  return [
    ...(before ? [] : [{ kind: 'opened' as const, pull }]),
    ...(!now.draft && before?.draft !== false ? [{ kind: 'ready-for-review' as const, pull }] : []),
    ...added.map((label) => ({ kind: 'label-added' as const, pull, label })),
    ...checksChange(pull, before, now),
    ...reviewChanges(pull, before, now),
    ...(now.merged ? [{ kind: 'merged' as const, pull }] : [])
  ]
}

function changesSince(previous: WatchedState, now: WatchedPull): PullChange[] {
  const before = previous.pulls[now.number]
  if (before) return changesOf(before, now)
  if (now.number > previous.highest) return changesOf(undefined, now)
  // Bekannt, aber nicht lesbar: Sicher ist nur, dass er offen war. Unbekannt und älter: wieder geöffnet, nichts gilt als neu.
  return before === null ? changesOf(remembered(undefined, now), now) : []
}

export function comparePulls(previous: WatchedState | undefined, read: PullsRead, at: number) {
  const { repository, highest } = read
  const known = previous?.repository === repository ? previous : undefined
  const own = read.pulls.filter(({ fork }) => !fork).sort((a, b) => a.number - b.number)
  const open = own.filter((now) => now.open)
  const pulls = Object.fromEntries(
    open.map((now) => [String(now.number), remembered(known?.pulls[now.number] ?? undefined, now)])
  )
  const state: WatchedState = { repository, at, highest: Math.max(highest, known?.highest ?? 0), pulls }
  return { state, changes: known ? own.flatMap((now) => changesSince(known, now)) : [] }
}
