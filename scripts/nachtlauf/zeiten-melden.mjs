// Meldet neue E2E-Zeiten als GitHub-Issue (testarchitektur/70, Job „E2E-Zeiten nachziehen“ in .github/workflows/electron-e2e.yml).
//
//   node scripts/nachtlauf/zeiten-melden.mjs --run=<id> --before=<s,s,s> --after=<s,s,s> --shift=<prozent>
//     [--repo=<besitzer/name>] [--dry-run]
// Die Sekunden je Teil und die Verschiebung kommen aus scripts/measure/e2e-timings.mjs (`$GITHUB_OUTPUT`). Ohne
// offenes Issue mit dem Label `e2e-zeiten` legt das Skript eins an, sonst kommentiert es das offene; übernommen werden
// die Zeiten lokal mit `npm run e2e:zeiten -- <lauf-id>`. Nur Node und `gh` (im Workflow `issues: write`), kein npm ci;
// `--dry-run` gibt nur aus, was entstünde.
import { execFileSync } from 'node:child_process'
import { TIMINGS_LABEL, openIssueNumber, parseParts, planTimingsIssue } from '../lib/e2e-zeiten.mjs'

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)
const dryRun = process.argv.includes('--dry-run')
const run = option('run') ?? ''
const repo = option('repo') ?? process.env.GITHUB_REPOSITORY
const before = parseParts(option('before') ?? '')
const after = parseParts(option('after') ?? '')
const shift = option('shift') ?? ''
if (!/^\d+$/.test(run) || !repo || !before || !after || !/^\d+$/.test(shift)) {
  console.error(
    'Aufruf: --run=<id> --before=<s,s,s> --after=<s,s,s> --shift=<prozent> [--repo=<besitzer/name>] [--dry-run]'
  )
  process.exit(2)
}

/** @param {string[]} args @param {string} [input] */
const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, maxBuffer: 16 * 1024 * 1024 })

// Über REST, nicht `gh issue list`: Das fragt die Suche, die neue Issues erst nach einer Weile findet.
const open = openIssueNumber(
  gh([
    'api',
    '--paginate',
    `repos/${repo}/issues?labels=${TIMINGS_LABEL}&state=open&per_page=100`,
    '--jq',
    '.[] | select(.pull_request | not) | .number'
  ])
)
const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com'
const plan = planTimingsIssue(
  open,
  { before, after, shift: Number(shift) },
  { id: Number(run), url: `${server}/${repo}/actions/runs/${run}` }
)
if (plan.action === 'create') {
  console.log(`Neues Issue: ${plan.title}\n${plan.body}`)
  if (!dryRun) {
    gh([
      'label',
      'create',
      TIMINGS_LABEL,
      '--repo',
      repo,
      '--force',
      '--color',
      'c5def5',
      '--description',
      'Neue E2E-Zeiten aus dem Nachtlauf (testarchitektur/70)'
    ])
    gh(
      ['issue', 'create', '--repo', repo, '--title', plan.title, '--label', TIMINGS_LABEL, '--body-file', '-'],
      plan.body
    )
  }
} else {
  console.log(`Kommentar an #${plan.number}:\n${plan.body}`)
  if (!dryRun) gh(['issue', 'comment', String(plan.number), '--repo', repo, '--body-file', '-'], plan.body)
}
