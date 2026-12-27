// Holt die gescheiterten E2E-Fälle eines CI-Laufs auf den Rechner (testarchitektur/73):
//   npm run ci:fehler -- <pr-nummer|lauf-id> [--repo=<besitzer>/<repo>]
// Bei einem Pull Request zählen die letzten Läufe seines Head-Commits je Workflow, davon die roten. Das Skript lädt
// die Diagnose-Artefakte der roten Jobs nach artifacts/ci/<lauf>/<artefakt>/ und nennt je gescheitertem Fall Datei,
// Titel, erste Meldung und die Pfade zu `error-context.md` und Trace, dazu die Fälle, die laut Urteil fehlen oder
// nicht liefen, und was die Wiederholung mit Trace einzeln ergab (scripts/lib/e2e-repeat.mjs). Die Logik steht in
// scripts/lib/ci-failures.mjs.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import {
  artifactsFor,
  chooseRuns,
  failedCases,
  failedJobs,
  formatRun,
  ghFailure,
  headCommit,
  parseJson,
  parseTarget,
  reasonText,
  repeatedCases,
  runView,
  unfinishedCases
} from '../lib/ci-failures.mjs'

const root = resolve(import.meta.dirname, '../..')
const args = process.argv.slice(2)
const repo = args.find((arg) => arg.startsWith('--repo='))?.slice('--repo='.length)
const env = repo ? { ...process.env, GH_REPO: repo } : process.env

/**
 * Beendet mit Meldung, ohne Stacktrace.
 * @param {import('../lib/ci-failures.mjs').CiReason} reason
 * @param {string} [detail]
 * @returns {never}
 */
function refuse(reason, detail) {
  console.error(reasonText(reason))
  if (detail) console.error(detail.trim().split('\n').slice(0, 3).join('\n'))
  process.exit(reason === 'missing-target' || reason === 'invalid-target' ? 2 : 1)
}

/**
 * Ruft `gh` auf; ein Fehler beendet mit seinem Grund.
 * @param {string[]} command
 * @returns {string}
 */
function gh(command) {
  const outcome = spawnSync('gh', command, { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (outcome.error || outcome.status !== 0) refuseCall(outcome)
  return outcome.stdout
}

/** Beendet mit dem Grund eines gescheiterten Aufrufs. @param {import('node:child_process').SpawnSyncReturns<string>} outcome */
function refuseCall(outcome) {
  const code = /** @type {NodeJS.ErrnoException | undefined} */ (outcome.error)?.code
  const stderr = outcome.stderr ?? ''
  refuse(ghFailure({ code, status: outcome.status, stderr }), stderr)
}

/** @param {string[]} command */
const ghJson = (command) => parseJson(gh(command))

/**
 * Die Dateien in einem heruntergeladenen Artefakt, deren Name so endet (`result.json`, `verdict.json`).
 * @param {string} dir
 * @param {string} suffix
 * @returns {string[]}
 */
function filesIn(dir, suffix) {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith(suffix))
    .map((name) => join(dir, name))
}

/** Ein Bericht oder Urteil; unlesbar ergibt `undefined`. @param {string} file */
function readReport(file) {
  return existsSync(file) ? parseJson(readFileSync(file, 'utf8')) : undefined
}

/** @param {string} path */
const shown = (path) => relative(process.cwd(), path) || path

/**
 * Lädt die Artefakte eines roten Jobs und liest seine gescheiterten Fälle (Bericht) und die Fälle, die laut Urteil
 * fehlen, nicht liefen oder übersprungen wurden.
 * @param {number} runId
 * @param {string[]} artifacts
 */
function casesOf(runId, artifacts) {
  const dirs = artifacts.map((name) => {
    const dir = join(root, 'artifacts', 'ci', String(runId), name)
    // `gh run download` legt keine Datei über eine vorhandene: Ein zweiter Aufruf lädt neu.
    rmSync(dir, { recursive: true, force: true })
    gh(['run', 'download', String(runId), '--name', name, '--dir', dir])
    return dir
  })
  const cases = dirs.flatMap((dir) =>
    filesIn(dir, 'result.json').flatMap((file) =>
      failedCases(readReport(file), dir).map((entry) => ({
        ...entry,
        contexts: entry.contexts.filter((path) => existsSync(path)).map(shown),
        traces: entry.traces.filter((path) => existsSync(path)).map(shown)
      }))
    )
  )
  const unfinished = dirs.flatMap((dir) =>
    filesIn(dir, 'verdict.json').flatMap((file) => unfinishedCases(readReport(file)))
  )
  const repeats = dirs.flatMap((dir) =>
    filesIn(dir, '-wiederholung.json').flatMap((file) => {
      const folder = dirname(file)
      const inside = readdirSync(folder, { recursive: true, encoding: 'utf8' })
      return repeatedCases(readReport(file), folder, inside).map((entry) => ({
        ...entry,
        contexts: entry.contexts.map(shown),
        traces: entry.traces.map(shown)
      }))
    })
  )
  return { cases, unfinished, repeats }
}

/** @param {import('../lib/ci-failures.mjs').RunEntry} entry */
function inspect(entry) {
  const run = runView(ghJson(['run', 'view', String(entry.databaseId), '--json', 'databaseId,workflowName,url,jobs']))
  if (!run) return refuse('gh-failed', `gh run view ${entry.databaseId}: Antwort ohne Lauf.`)
  const red = failedJobs(run.jobs)
  if (!red.length) return undefined
  const available = gh([
    'api',
    '--paginate',
    `repos/{owner}/{repo}/actions/runs/${run.databaseId}/artifacts`,
    '--jq',
    '.artifacts[] | select(.expired | not) | .name'
  ])
    .split('\n')
    .filter(Boolean)
  const { downloads, withoutArtifact } = artifactsFor(red, available)
  return formatRun({
    run,
    jobs: [
      ...downloads.map(({ job, artifacts }) => ({ job, artifacts, ...casesOf(run.databaseId, artifacts) })),
      ...withoutArtifact.map((job) => ({ job, artifacts: [], cases: [] }))
    ]
  })
}

const target = parseTarget(args.find((arg) => !arg.startsWith('--')))
if ('reason' in target) refuse(target.reason)
else {
  gh(['auth', 'status'])
  /** @type {import('../lib/ci-failures.mjs').RunEntry[]} */
  let runs = [{ databaseId: target.id }]
  if (target.kind === 'pr') {
    const sha = headCommit(ghJson(['pr', 'view', String(target.id), '--json', 'headRefOid']))
    if (!sha) refuse('gh-failed', `gh pr view ${target.id}: Antwort ohne Head-Commit.`)
    runs = chooseRuns(
      ghJson([
        'run',
        'list',
        '--commit',
        sha,
        '--limit',
        '100',
        '--json',
        'databaseId,workflowName,status,conclusion,createdAt'
      ])
    )
    if (!runs.length) console.log(`Kein roter Lauf zu PR #${target.id} (Commit ${String(sha).slice(0, 9)}).`)
  }
  const sections = runs.map(inspect).filter((text) => text !== undefined)
  if (runs.length && !sections.length) console.log('Kein roter Job in den Läufen.')
  if (sections.length) console.log(sections.join('\n\n'))
}
