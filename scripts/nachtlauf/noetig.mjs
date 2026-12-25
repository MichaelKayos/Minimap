// Schreibt `neu=true` oder `neu=false` für GITHUB_OUTPUT nach stdout (testarchitektur/105, Job „Neuer Stand“ in
// electron-e2e.yml): Hat der Stand schon einen grünen Nachtlauf? Fragt GitHub über `gh`, nur bei einem geplanten Lauf.
import { execFileSync } from 'node:child_process'
import { nightlyNeeded } from '../lib/nachtlauf-noetig.mjs'

const { GITHUB_EVENT_NAME: event = '', GITHUB_REPOSITORY: repo, GITHUB_SHA: sha = '' } = process.env
const path = `repos/${repo}/actions/workflows/electron-e2e.yml/runs?event=schedule&head_sha=${sha}&per_page=100`
const runs =
  event === 'schedule' ? JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' })).workflow_runs : []
process.stdout.write(`neu=${nightlyNeeded(event, sha, runs)}\n`)
