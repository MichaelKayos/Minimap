// Erfasst die Entwicklungsmetriken aus GitHub und Git (infrastructure/28, docs/metriken.md):
//   npm run metriken -- [--wochen=<1–26>] [--repo=<besitzer>/<repo>] [--ohne-coverage]
// Liest nur. Schreibt artifacts/metriken/metriken.json und metriken.md, die Tabelle auch auf die Konsole und, wenn gesetzt,
// an `$GITHUB_STEP_SUMMARY`. Braucht eine angemeldete GitHub CLI.
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import * as v from 'valibot'
import { ghOutcome } from '../lib/e2e-zeiten-lokal.mjs'
import { createdDates, metricsMarkdown, metricsOf, NOT_MEASURED, pullOf, weeksUntil } from '../lib/metriken.mjs'

const root = resolve(import.meta.dirname, '../..')
/** @param {string} name */
const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)

/** Beendet mit Meldung, ohne Stacktrace. @param {string} message @param {number} [code] @returns {never} */
function refuse(message, code = 1) {
  console.error(message)
  process.exit(code)
}

/** @param {string[]} args */
function gh(args) {
  const result = ghOutcome(spawnSync('gh', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }))
  return 'message' in result ? refuse(result.message) : result.stdout
}

/** @param {string[]} args */
function git(args) {
  const { status, stdout } = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return status === 0 ? stdout : undefined
}

/**
 * Alle Seiten einer Antwort, geprüft gegen das Schema einer Seite.
 * @template {v.GenericSchema} S
 * @param {S} page
 * @param {string[]} args
 * @returns {v.InferOutput<S>[]}
 */
const pages = (page, args) => {
  // Auch ältere gh-Versionen ohne --slurp liefern mit tojson eine JSON-Zeile je Seite.
  const lines = gh(['api', '--paginate', '--jq', 'tojson', ...args])
    .trim()
    .split('\n')
  return v.parse(
    v.array(page),
    lines.map((line) => JSON.parse(line))
  )
}

const PullPage = v.object({
  data: v.object({
    repository: v.object({
      pullRequests: v.object({
        nodes: v.array(
          v.object({
            number: v.number(),
            createdAt: v.string(),
            mergedAt: v.string(),
            commits: v.object({ nodes: v.array(v.object({ commit: v.object({ authoredDate: v.string() }) })) }),
            timelineItems: v.object({
              pageInfo: v.object({ hasNextPage: v.boolean() }),
              nodes: v.array(
                v.object({
                  __typename: v.string(),
                  createdAt: v.string(),
                  label: v.optional(v.object({ name: v.string() }))
                })
              )
            })
          })
        )
      })
    })
  })
})
const QUERY = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: MERGED, first: 50, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number createdAt mergedAt
        commits(first: 1) { nodes { commit { authoredDate } } }
        timelineItems(first: 100, itemTypes: [READY_FOR_REVIEW_EVENT, LABELED_EVENT, UNLABELED_EVENT]) {
          pageInfo { hasNextPage }
          nodes {
            __typename
            ... on ReadyForReviewEvent { createdAt }
            ... on LabeledEvent { createdAt label { name } }
            ... on UnlabeledEvent { createdAt label { name } }
          }
        }
      }
    }
  }
}`

/** @param {string} repo */
function readPulls(repo) {
  const [owner, name] = repo.split('/')
  const found = pages(PullPage, ['graphql', '-f', `query=${QUERY}`, '-f', `owner=${owner}`, '-f', `name=${name}`])
  return found.flatMap(({ data }) => data.repository.pullRequests.nodes).map(pullOf)
}

const RunPage = v.object({
  total_count: v.number(),
  workflow_runs: v.array(
    v.object({
      event: v.string(),
      head_branch: v.nullable(v.string()),
      conclusion: v.nullable(v.string()),
      created_at: v.string(),
      run_started_at: v.string(),
      updated_at: v.string()
    })
  )
})
/** GitHub liefert je gefilterter Abfrage höchstens so viele Läufe; darum eine Abfrage je Woche. */
const RUN_LIMIT = 1000

/** @param {string} repo @param {import('../lib/metriken.d.mts').Period[]} weeks */
function readRuns(repo, weeks) {
  const runs = weeks.flatMap(({ from, to }) => {
    const until = new Date(Date.parse(to) - 1000).toISOString()
    const created = `${from.slice(0, 19)}Z..${until.slice(0, 19)}Z`
    const found = pages(RunPage, [`repos/${repo}/actions/workflows/checks.yml/runs?per_page=100&created=${created}`])
    if ((found[0]?.total_count ?? 0) > RUN_LIMIT)
      console.error(`Warnung: Woche ab ${from.slice(0, 10)} hat mehr als ${RUN_LIMIT} Läufe, die ältesten fehlen.`)
    return found.flatMap(({ workflow_runs }) => workflow_runs)
  })
  /** @param {(run: (typeof runs)[number]) => boolean} wanted */
  const select = (wanted) =>
    runs.filter(wanted).map((run) => ({
      createdAt: run.created_at,
      startedAt: run.run_started_at,
      endedAt: run.updated_at,
      conclusion: run.conclusion
    }))
  return {
    mainRuns: select(({ event, head_branch }) => event === 'push' && head_branch === 'main'),
    pullRuns: select(({ event }) => event === 'pull_request')
  }
}

const Releases = v.array(v.object({ draft: v.boolean(), published_at: v.nullable(v.string()) }))
/** @param {string} repo */
const readReleases = (repo) =>
  pages(Releases, [`repos/${repo}/releases?per_page=100`])
    .flat()
    .flatMap(({ draft, published_at }) => (!draft && published_at ? [published_at] : []))

/** Anlagedaten der Bug-Tickets im Arbeitsstand; ohne vollständigen Verlauf `null`. */
function readDefects() {
  if (git(['rev-parse', '--is-shallow-repository'])?.trim() !== 'false') return null
  const log = git([
    ...['-c', 'core.quotepath=false', '-c', 'diff.renameLimit=5000', 'log', '--reverse', '-M', '--name-status'],
    ...['--diff-filter=AR', '--format=@%cI', '--', '.scratch']
  ])
  const bugs = git(['grep', '-lE', String.raw`^\*\*Type:\*\* bug`, '--', '.scratch/*/issues/*.md'])
  if (log === undefined || bugs === undefined) return null
  const dates = createdDates(log)
  return bugs.split('\n').flatMap((path) => dates.get(path) ?? [])
}

const ARTIFACT = 'metriken-coverage'
const ArtifactPage = v.object({
  artifacts: v.array(
    v.object({
      created_at: v.string(),
      expired: v.boolean(),
      workflow_run: v.nullable(v.object({ id: v.number(), head_branch: v.nullable(v.string()) }))
    })
  )
})
const Summary = v.object({ statements: v.nullable(v.number()), branches: v.nullable(v.number()) })

/** Je Woche die letzte Coverage von main. @param {string} repo @param {import('../lib/metriken.d.mts').Period[]} weeks */
function readCoverage(repo, weeks) {
  const all = pages(ArtifactPage, [`repos/${repo}/actions/artifacts?per_page=100&name=${ARTIFACT}`])
    .flatMap(({ artifacts }) => artifacts)
    .filter(({ expired, workflow_run }) => !expired && workflow_run?.head_branch === 'main')
    .toSorted((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
  return weeks.flatMap(({ from, to }) => {
    const latest = all.find(
      ({ created_at: at }) => Date.parse(at) >= Date.parse(from) && Date.parse(at) < Date.parse(to)
    )
    if (!latest?.workflow_run) return []
    const dir = mkdtempSync(join(tmpdir(), 'metriken-'))
    try {
      gh(['run', 'download', String(latest.workflow_run.id), '--repo', repo, '--name', ARTIFACT, '--dir', dir])
      const summary = v.parse(Summary, JSON.parse(readFileSync(join(dir, `${ARTIFACT}.json`), 'utf8')))
      return [{ at: latest.created_at, ...summary }]
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}

const count = Number(option('wochen') ?? '8')
if (!Number.isInteger(count) || count < 1 || count > 26) refuse('--wochen muss eine ganze Zahl von 1 bis 26 sein.', 2)
const repo =
  option('repo') ??
  process.env.GITHUB_REPOSITORY ??
  gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim()
if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) refuse(`Kein Repository: ${repo}`, 2)

const now = new Date()
const weeks = weeksUntil(count, now)
const sources = {
  pulls: readPulls(repo),
  ...readRuns(repo, weeks),
  releases: readReleases(repo),
  defects: readDefects(),
  coverage: process.argv.includes('--ohne-coverage') ? [] : readCoverage(repo, weeks)
}
const whole = { from: weeks[0]?.from ?? now.toISOString(), to: now.toISOString() }
/** @type {import('../lib/metriken.d.mts').Report} */
const report = {
  schemaVersion: 1,
  repo,
  generatedAt: now.toISOString(),
  total: { ...whole, metrics: metricsOf(sources, whole) },
  weeks: weeks.map((week) => ({ ...week, metrics: metricsOf(sources, week) })),
  notMeasured: NOT_MEASURED
}
const markdown = metricsMarkdown(report)
const out = join(root, 'artifacts', 'metriken')
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'metriken.json'), `${JSON.stringify(report, null, 2)}\n`)
writeFileSync(join(out, 'metriken.md'), markdown)
console.log(markdown)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
