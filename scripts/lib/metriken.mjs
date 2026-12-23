// Rechnet die Entwicklungsmetriken aus (infrastructure/28, docs/metriken.md). Pur: `gh`, Git und Dateien bedient
// scripts/measure/metriken.mjs. Zeiten sind ISO-Zeitstempel, Wochen beginnen montags um 00:00 UTC.

/**
 * @typedef {import('./metriken.d.mts').Pull} Pull
 * @typedef {import('./metriken.d.mts').Run} Run
 * @typedef {import('./metriken.d.mts').Period} Period
 * @typedef {import('./metriken.d.mts').Sources} Sources
 * @typedef {import('./metriken.d.mts').Metrics} Metrics
 * @typedef {import('./metriken.d.mts').Spread} Spread
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const WEEK = 7 * 24 * HOUR
const ACTIVE = ['stage:ideation', 'stage:design', 'stage:refinement', 'stage:in-development']
const WAITING = ['stage:in-review', 'blocked']
const FAILED = ['failure', 'timed_out', 'startup_failure']

/** Was Minimap nicht messen kann, mit Grund: Der Bericht nennt es, statt eine Zahl zu erfinden. */
export const NOT_MEASURED = [
  { metric: 'Uptime', reason: 'Minimap ist eine Desktop-App ohne Dienst; ersatzweise steht „main grün“ im Bericht.' },
  { metric: 'Fehlerrate im Betrieb', reason: 'Die App sendet keine Telemetrie.' }
]

/** @param {string} iso */
const ms = (iso) => Date.parse(iso)
/** @param {string} iso @param {Period} period */
const within = (iso, { from, to }) => ms(iso) >= ms(from) && ms(iso) < ms(to)

/**
 * Die letzten `count` Wochen bis `now`, die laufende eingeschlossen; sie endet mit `now`.
 * @param {number} count
 * @param {Date} now
 * @returns {Period[]}
 */
export function weeksUntil(count, now) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const monday = today - ((now.getUTCDay() + 6) % 7) * 24 * HOUR
  return Array.from({ length: count }, (_, index) => {
    const from = monday - (count - 1 - index) * WEEK
    return { from: new Date(from).toISOString(), to: new Date(Math.min(from + WEEK, now.getTime())).toISOString() }
  })
}

/**
 * Median und 85. Perzentil (nächster Rang); ohne Werte `null`.
 * @param {number[]} values
 * @returns {Spread | null}
 */
export function spread(values) {
  if (!values.length) return null
  const sorted = values.toSorted((a, b) => a - b)
  const middle = sorted.length / 2
  const median = (Number(sorted[Math.ceil(middle) - 1]) + Number(sorted[Math.floor(middle)])) / 2
  return { median, p85: Number(sorted[Math.ceil(sorted.length * 0.85) - 1]), count: values.length }
}

/**
 * Ein Pull Request aus der GraphQL-Antwort. Ist sein Verlauf länger als eine Seite, zählen seine Stufen nicht.
 * @param {import('./metriken.d.mts').PullNode} node
 * @returns {Pull}
 */
export function pullOf({ number, createdAt, mergedAt, commits, timelineItems: { nodes, pageInfo } }) {
  const labels = nodes.flatMap(({ __typename, createdAt: at, label }) =>
    label ? [{ at, label: label.name, added: __typename === 'LabeledEvent' }] : []
  )
  return {
    number,
    createdAt,
    mergedAt,
    firstCommitAt: commits.nodes[0]?.commit.authoredDate ?? null,
    readyAt: nodes.findLast((event) => event.__typename === 'ReadyForReviewEvent')?.createdAt ?? null,
    labels: pageInfo.hasNextPage ? null : labels
  }
}

/**
 * Stunden eines Pull Requests in aktiven und wartenden Stufen, von der Eröffnung bis zum Merge. `blocked` geht jeder
 * Stufe vor. Zeit ohne Stufe zählt nirgends.
 * @param {Pull} pull
 */
export function stageHours(pull) {
  const labels = new Set()
  let since = ms(pull.createdAt)
  const hours = { active: 0, waiting: 0 }
  /** @param {number} until */
  const book = (until) => {
    const spent = Math.max(0, until - since) / HOUR
    if (WAITING.some((label) => labels.has(label))) hours.waiting += spent
    else if (ACTIVE.some((label) => labels.has(label))) hours.active += spent
    since = Math.max(since, until)
  }
  for (const { at, label, added } of (pull.labels ?? []).toSorted((a, b) => ms(a.at) - ms(b.at))) {
    book(Math.min(ms(at), ms(pull.mergedAt)))
    if (added) labels.add(label)
    else labels.delete(label)
  }
  book(ms(pull.mergedAt))
  return hours
}

/** Abgeschlossene Läufe mit Urteil, nach Start; abgebrochene und übersprungene sagen nichts. @param {Run[]} runs */
const judged = (runs) =>
  runs
    .filter(({ conclusion }) => conclusion === 'success' || FAILED.includes(conclusion ?? ''))
    .toSorted((a, b) => ms(a.createdAt) - ms(b.createdAt))
/** @param {Run} run */
const failed = (run) => run.conclusion !== 'success'

/**
 * Die Abschnitte, in denen main rot war: vom Ende des ersten roten bis zum Ende des nächsten grünen Laufs.
 * @param {Run[]} runs Läufe auf main
 * @returns {{ from: string, to: string | null }[]}
 */
export function outages(runs) {
  /** @type {{ from: string, to: string | null }[]} */
  const found = []
  for (const run of judged(runs)) {
    const open = found.at(-1)?.to === null ? found.at(-1) : undefined
    if (failed(run) && !open) found.push({ from: run.endedAt, to: null })
    if (!failed(run) && open) open.to = run.endedAt
  }
  return found
}

/**
 * Anteil der Zeit, in der main grün war, ab dem ersten bekannten Lauf.
 * @param {Run[]} runs
 * @param {Period} period
 */
function greenShare(runs, { from, to }) {
  const first = judged(runs)[0]
  if (!first) return null
  const start = Math.max(ms(from), ms(first.endedAt))
  const total = ms(to) - start
  if (total <= 0) return null
  const red = outages(runs).reduce(
    (sum, gap) => sum + Math.max(0, Math.min(ms(gap.to ?? to), ms(to)) - Math.max(ms(gap.from), start)),
    0
  )
  return 1 - red / total
}

/** @param {Run[]} runs */
function failureRate(runs) {
  const done = judged(runs)
  const count = done.filter(failed).length
  return done.length ? { failed: count, total: done.length, rate: count / done.length } : null
}

/** @param {Run[]} runs */
const buildMinutes = (runs) =>
  spread(
    runs
      .filter(({ conclusion }) => conclusion === 'success')
      .map((run) => (ms(run.endedAt) - ms(run.startedAt)) / MINUTE)
  )

/** @param {Pull[]} pulls */
function flow(pulls) {
  const hours = pulls.map(stageHours).filter(({ active, waiting }) => active + waiting > 0)
  const active = hours.reduce((sum, one) => sum + one.active, 0)
  const waiting = hours.reduce((sum, one) => sum + one.waiting, 0)
  return hours.length ? { active, waiting, share: active / (active + waiting), count: hours.length } : null
}

/**
 * Die Metriken eines Zeitraums.
 * @param {Sources} sources
 * @param {Period} period
 * @returns {Metrics}
 */
export function metricsOf(sources, period) {
  const pulls = sources.pulls.filter(({ mergedAt }) => within(mergedAt, period))
  const main = sources.mainRuns.filter(({ createdAt }) => within(createdAt, period))
  const prs = sources.pullRuns.filter(({ createdAt }) => within(createdAt, period))
  /** @param {(pull: Pull) => string | null} start */
  const untilMerge = (start) =>
    spread(
      pulls.flatMap((pull) => {
        const at = start(pull)
        return at ? [Math.max(0, ms(pull.mergedAt) - ms(at)) / HOUR] : []
      })
    )
  const recovered = outages(sources.mainRuns).flatMap(({ from, to }) =>
    to && within(to, period) ? [(ms(to) - ms(from)) / HOUR] : []
  )
  return {
    throughput: pulls.length,
    cycleHours: untilMerge(({ firstCommitAt, createdAt }) =>
      firstCommitAt && ms(firstCommitAt) < ms(createdAt) ? firstCommitAt : createdAt
    ),
    pullHours: untilMerge(({ createdAt }) => createdAt),
    reviewHours: untilMerge(({ readyAt }) => readyAt),
    flow: flow(pulls),
    buildMinutes: buildMinutes(main),
    pullBuildMinutes: buildMinutes(prs),
    pullBuildFailures: failureRate(prs),
    changeFailures: failureRate(main),
    recoveryHours: spread(recovered),
    greenShare: greenShare(sources.mainRuns, period),
    deployments: sources.releases.filter((at) => within(at, period)).length,
    defects: sources.defects ? sources.defects.filter((at) => within(at, period)).length : null,
    coverage:
      sources.coverage
        .filter(({ at }) => within(at, period))
        .toSorted((a, b) => ms(a.at) - ms(b.at))
        .at(-1) ?? null
  }
}

/**
 * Anteil der ausgeführten Anweisungen und Zweige aus dem Istanbul-JSON von Vitest.
 * @param {Record<string, { s: Record<string, number>, b: Record<string, number[]> }>} files
 */
export function coverageSummary(files) {
  /** @param {number[]} hits */
  const share = (hits) => (hits.length ? hits.filter((count) => count > 0).length / hits.length : null)
  const all = Object.values(files)
  return {
    statements: share(all.flatMap(({ s }) => Object.values(s))),
    branches: share(all.flatMap(({ b }) => Object.values(b).flat()))
  }
}

/**
 * Anlagedatum je heutigem Pfad aus `git log --reverse --name-status --diff-filter=AR --format=@%cI`; eine
 * Umbenennung behält das Datum.
 * @param {string} log
 * @returns {Map<string, string>}
 */
export function createdDates(log) {
  /** @type {Map<string, string>} */
  const dates = new Map()
  let at = ''
  for (const line of log.split(/\r?\n/)) {
    const [status = '', path = '', renamed = ''] = line.split('\t')
    if (line.startsWith('@')) at = line.slice(1)
    else if (status === 'A') dates.set(path, at)
    else if (status.startsWith('R')) {
      dates.set(renamed, dates.get(path) ?? at)
      dates.delete(path)
    }
  }
  return dates
}

const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 })
/** @param {number | null | undefined} value */
const share = (value) => (value == null ? '–' : percent.format(value))
/** @param {Spread | null} value @param {string} unit */
const range = (value, unit) =>
  value ? `${number.format(value.median)} / ${number.format(value.p85)} ${unit} (${value.count})` : '–'
/** @param {Metrics['changeFailures']} value */
const rate = (value) => (value ? `${share(value.rate)} (${value.failed}/${value.total})` : '–')

/** @type {[string, (metrics: Metrics) => string][]} */
const ROWS = [
  ['Durchsatz (gemergte PRs)', (m) => String(m.throughput)],
  ['Cycle Time (erster Commit bis Merge)', (m) => range(m.cycleHours, 'h')],
  ['PR Cycle Time (Eröffnung bis Merge)', (m) => range(m.pullHours, 'h')],
  ['Review-Zeit (bereit bis Merge)', (m) => range(m.reviewHours, 'h')],
  ['Arbeitszeit-Anteil laut Stufen', (m) => (m.flow ? `${share(m.flow.share)} (${m.flow.count})` : '–')],
  ['CI Build Time auf main', (m) => range(m.buildMinutes, 'min')],
  ['CI Build Time in PRs', (m) => range(m.pullBuildMinutes, 'min')],
  ['CI-Fehlerrate in PRs', (m) => rate(m.pullBuildFailures)],
  ['Change Failure Rate (main rot)', (m) => rate(m.changeFailures)],
  ['Wiederherstellung von main', (m) => range(m.recoveryHours, 'h')],
  ['main grün (Zeitanteil)', (m) => share(m.greenShare)],
  ['Deployment Frequency (Releases)', (m) => String(m.deployments)],
  ['Neue Defekte (Bug-Tickets)', (m) => (m.defects === null ? '–' : String(m.defects))],
  ['Coverage (Anweisungen)', (m) => share(m.coverage?.statements)]
]

/**
 * Der Bericht als Markdown: eine Spalte je Woche, die letzte für den ganzen Zeitraum.
 * @param {import('./metriken.d.mts').Report} report
 */
export function metricsMarkdown({ repo, generatedAt, total, weeks }) {
  const columns = [...weeks, total]
  const heads = [...weeks.map(({ from }) => `ab ${from.slice(8, 10)}.${from.slice(5, 7)}.`), 'Gesamt']
  /** @param {string[]} cells */
  const row = (cells) => `| ${cells.join(' | ')} |`
  return [
    `## Entwicklungsmetriken ${repo}`,
    '',
    `Stand ${generatedAt.slice(0, 16).replace('T', ' ')} UTC. Zeiten als Median / 85. Perzentil, in Klammern die Anzahl. Definitionen und Grenzen: docs/metriken.md.`,
    '',
    row(['Metrik', ...heads]),
    row(['---', ...heads.map(() => '---:')]),
    ...ROWS.map(([label, cell]) => row([label, ...columns.map(({ metrics }) => cell(metrics))])),
    '',
    ...NOT_MEASURED.map(({ metric, reason }) => `- **${metric}:** nicht gemessen. ${reason}`),
    ''
  ].join('\n')
}
