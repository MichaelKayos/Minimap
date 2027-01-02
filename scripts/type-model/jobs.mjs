/** Ordnet rote PR-Läufe dem ersten fehlgeschlagenen Schritt je Job zu. Keine Protokolle oder Befehlsargumente speichern. */
import { jobStep } from './facts.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const { repo, generatedAt, total } = JSON.parse(readFileSync('artifacts/metriken/metriken.json', 'utf8'))
if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Ungültiger Repositoryname')
function api(path, query) {
  return execFileSync('gh', ['api', '--paginate', 'repos/' + repo + '/actions/' + path, '--jq', query], {
    encoding: 'utf8',
    timeout: 45000,
    maxBuffer: 16000000
  })
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((s) => JSON.parse(s))
}
const interval =
  total.from.slice(0, 19) + 'Z..' + new Date(Date.parse(total.to) - 1000).toISOString().slice(0, 19) + 'Z'
const ids = api(
  'workflows/checks.yml/runs?event=pull_request&per_page=100&created=' + interval,
  '.workflow_runs[] | select(.conclusion=="failure" or .conclusion=="timed_out" or .conclusion=="startup_failure") | .id'
)
const runs = []
for (const id of ids.slice(0, 60)) {
  try {
    const jobs = api(
      'runs/' + id + '/jobs?per_page=100',
      '.jobs[] | select(.conclusion=="failure" or .conclusion=="timed_out") | {name,step:([.steps[]? | select(.conclusion=="failure" or .conclusion=="timed_out")|.name][0])} | tojson'
    )
    const failed = jobs.filter((job) => !['Entwurf grün', 'CI grün'].includes(job.name))
    runs.push({
      id,
      steps: failed.map(jobStep)
    })
  } catch {
    console.warn('Kein Jobbericht für', id)
  }
}
const output = process.argv[2] ?? 'Inspector'
mkdirSync(output, { recursive: true })
writeFileSync(join(output, 'CI-Jobs.json'), JSON.stringify({ repo, generatedAt, runs }))
console.log(runs.length, 'Läufe mit Jobbericht von', total.metrics.pullBuildFailures?.failed ?? 0)
