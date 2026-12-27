// Übernimmt die offenen Issues roter Nachtläufe als Tickets (testarchitektur/66): `npm run nachtlauf:tickets`.
//
//   node scripts/nachtlauf/tickets.mjs [--repo=<besitzer/name>] [--dry-run]
// Liest per `gh` die offenen Issues mit dem Label `nachtlauf` (ohne `--repo` das Repository von `origin`), legt je
// Issue ohne Ticket eines unter `.scratch/testarchitektur/issues/` an und ergänzt vorhandene um neue Kommentare
// (scripts/lib/nachtlauf-tickets.mjs). Schreibt nur in diesen Ordner; `--dry-run` zeigt nur, was entstünde. Ein
// zweiter Aufruf ändert nichts. Issues und Text aus Kommentaren übernimmt er nur vom Workflow und von Mitarbeitenden
// des Repositorys (OWNER, MEMBER, COLLABORATOR); von anderen Kommentaren nur den Link, andere Issues gar nicht.
import { execFileSync } from 'node:child_process'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { LABEL } from '../lib/nachtlauf.mjs'
import { parseJson } from '../lib/ci-failures.mjs'
import { associationsFrom, issuesFrom, planTickets } from '../lib/nachtlauf-tickets.mjs'

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length)
const dryRun = process.argv.includes('--dry-run')
const repo = option('repo')
const folder = resolve(import.meta.dirname, '../../.scratch/testarchitektur/issues')

// `{owner}/{repo}` setzt `gh api` aus GH_REPO, sonst aus `origin`.
const env = repo ? { ...process.env, GH_REPO: repo } : process.env
/** @param {string[]} args */
const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024 })
const fields = 'number,url,title,body,createdAt,author,comments'
const listed = gh(['issue', 'list', '--label', LABEL, '--state', 'open', '--json', fields, '--limit', '500'])
// Die Rolle der Verfasser kennt nur die REST-Schnittstelle; über sie, nicht die Suche, auch frische Issues.
const roles = associationsFrom(
  gh([
    'api',
    '--paginate',
    `repos/{owner}/{repo}/issues?labels=${LABEL}&state=open&per_page=100`,
    '--jq',
    '.[] | select(.pull_request | not) | {number, author_association}'
  ])
)
const issues = issuesFrom(parseJson(listed), roles)

const names = (await readdir(folder)).filter((name) => name.endsWith('.md'))
const tickets = await Promise.all(
  names.map(async (name) => ({ name, text: (await readFile(join(folder, name), 'utf8')).replace(/\r\n/g, '\n') }))
)
const plan = planTickets(issues, tickets)
const actions = plan.filter((action) => action.action !== 'untrusted')
console.log(
  `${issues.length} offene Issues mit dem Label ${LABEL}, ${actions.length} Änderungen${dryRun ? ' (Trockenlauf)' : ''}.`
)
for (const action of plan)
  if (action.action === 'untrusted')
    console.log(`Issue #${action.issue} nicht übernommen: angelegt ohne Rechte im Repository (${action.url}).`)
for (const action of actions) {
  if (action.action === 'create') console.log(`Neues Ticket ${action.name} aus Issue #${action.issue}`)
  else console.log(`${action.name}: ${action.added} Einträge aus Issue #${action.issue}`)
  if (dryRun) console.log(action.action === 'create' ? action.text : '')
  else await writeFile(join(folder, action.name), action.text)
}
