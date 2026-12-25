// Meldet einen roten Nachtlauf als GitHub-Issue (testarchitektur/66, .github/workflows/nachtlauf-melden.yml), dazu aus jedem
// Nachtlauf, auch einem grünen, die Eingriffe des Gerüsts (testarchitektur/96, scripts/lib/nachtlauf-eingriffe.mjs).
//
//   node scripts/nachtlauf/melden.mjs --run=<id> --dir=<artefakte> [--attempt=<n>] [--repo=<besitzer/name>] [--dry-run]
// Liest die Berichte unter `--dir` (je Artefakt ein Ordner, wie `gh run download` sie anlegt: `*-result.json` und
// `*-verdict.json` der E2E-Teile, `flakes-<system>.json` und `*-eingriffe.json` des Flake-Laufs) und die Jobs des Laufs, plant mit
// scripts/lib/nachtlauf.mjs je Fall ein Issue oder einen Kommentar und führt den Plan über `gh` aus. `--dry-run`
// gibt den Plan nur aus und schreibt nichts. Ohne `--attempt` gilt der letzte Versuch des Laufs. `gh` braucht `GH_TOKEN` (im Workflow `issues: write`, `actions: read`).
import { execFileSync } from 'node:child_process'
import { appendFile, readdir, readFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import {
  LABEL,
  commentsFrom,
  findingsFromJobs,
  findingsFromReports,
  issueKey,
  jobsFrom,
  openIssuesFrom,
  planIssues,
  runInfoFrom
} from '../lib/nachtlauf.mjs'
import {
  findingsFromInterventions,
  interventionMarkdown,
  interventionsFromReports
} from '../lib/nachtlauf-eingriffe.mjs'
import { parseJson } from '../lib/ci-failures.mjs'

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)
const dryRun = process.argv.includes('--dry-run')
const run = option('run')
const dir = option('dir')
const repo = option('repo') ?? process.env.GITHUB_REPOSITORY
const requested = option('attempt')
if (!run || !/^\d+$/.test(run) || !dir || !repo || (requested !== undefined && !/^\d+$/.test(requested))) {
  console.error('Aufruf: --run=<id> --dir=<artefakte> [--attempt=<n>] [--repo=<besitzer/name>] [--dry-run]')
  process.exit(2)
}

/** @param {string[]} args @param {string} [input] */
const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024 })
/** @param {string} path */
const readJson = (path) => readFile(path, 'utf8').then(parseJson, () => undefined)

const runInfo = runInfoFrom(parseJson(gh(['api', `repos/${repo}/actions/runs/${run}`])), run, requested)
if (!runInfo) {
  console.error(`Lauf ${run}: Die Antwort von GitHub hat nicht Name, Adresse und Datum des Laufs.`)
  process.exit(1)
}
const { workflow, attempt } = runInfo

// Je Artefakt ein Ordner: Bericht und Urteil der E2E-Teile, die Flake-Listen; die übrigen Dateien liest es nicht.
const files = (await readdir(dir, { recursive: true }).catch(() => []))
  .map((path) => path.split(sep).join('/'))
  .filter((path) => /-(?:result|verdict|eingriffe)\.json$|(?:^|\/)flakes-[a-z]+\.json$/.test(path))
const reports = await Promise.all(files.map(async (path) => ({ path, data: await readJson(join(dir, path)) })))
const { findings, covered } = findingsFromReports(reports, workflow)
const interventions = interventionsFromReports(reports)
findings.push(...findingsFromInterventions(interventions, workflow))
const report = interventionMarkdown(interventions)
if (report) console.log(report)
if (report && process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report)

const jobs = jobsFrom(
  gh([
    'api',
    `repos/${repo}/actions/runs/${run}/attempts/${attempt}/jobs`,
    '--paginate',
    '--jq',
    '.jobs[] | {name, conclusion, steps: [(.steps // [])[] | {name, conclusion}]}'
  ])
)
findings.push(...findingsFromJobs(jobs, workflow, covered))

// Über REST, nicht `gh issue list`: Das fragt die Suche, die neue Issues erst nach einer Weile findet. Kommentare
// nur für Issues, deren Fall wieder rot ist (sie zeigen, ob dieser Lauf schon gemeldet ist).
const keys = new Set(findings.map((one) => one.key))
const listed = openIssuesFrom(
  gh([
    'api',
    '--paginate',
    `repos/${repo}/issues?labels=${LABEL}&state=open&per_page=100`,
    '--jq',
    '.[] | select(.pull_request | not) | {number, body}'
  ])
)
const open = listed.map(({ number, body }) => {
  if (!keys.has(issueKey(body) ?? '')) return { number, body, comments: [] }
  const comments = commentsFrom(
    gh(['api', '--paginate', `repos/${repo}/issues/${number}/comments?per_page=100`, '--jq', '.[] | {body}'])
  )
  return { number, body, comments }
})
const actions = planIssues(findings, open, runInfo)
console.log(`${workflow}, Lauf ${run}/${attempt}: ${findings.length} Fälle, ${actions.length} Änderungen.`)
if (!dryRun && actions.length)
  gh([
    'label',
    'create',
    LABEL,
    '--repo',
    repo,
    '--force',
    '--color',
    'b60205',
    '--description',
    'Roter Nachtlauf (testarchitektur/66)'
  ])
for (const action of actions) {
  if (action.action === 'create') {
    console.log(`Neues Issue: ${action.title}\n${action.body}`)
    if (!dryRun)
      gh(
        ['issue', 'create', '--repo', repo, '--title', action.title, '--label', LABEL, '--body-file', '-'],
        action.body
      )
  } else {
    console.log(`Kommentar an #${action.number}:\n${action.body}`)
    if (!dryRun) gh(['issue', 'comment', String(action.number), '--repo', repo, '--body-file', '-'], action.body)
  }
}
