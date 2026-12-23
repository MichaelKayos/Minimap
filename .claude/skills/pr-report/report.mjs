import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as v from 'valibot'

const repository = v.pipe(v.string(), v.regex(/^[\w.-]+\/[\w.-]+$/))
const pull = v.object({
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  title: v.string(),
  draft: v.boolean(),
  updated_at: v.pipe(v.string(), v.isoTimestamp()),
  user: v.nullable(v.object({ login: v.string() })),
  assignees: v.array(v.object({ login: v.string() })),
  labels: v.array(v.object({ name: v.string() }))
})
const stages = new Map([
  ['stage:ideation', 'Idee'],
  ['stage:design', 'Entwurf'],
  ['stage:refinement', 'Verfeinerung'],
  ['stage:in-development', 'In Entwicklung'],
  ['stage:in-review', 'Im Review']
])
const priorities = ['P0', 'P1', 'P2', 'P3']
const escape = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const day = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
})

function describe(pr) {
  const labels = pr.labels.map((l) => l.name)
  const ranks = priorities.filter((p) => labels.includes('priority:' + p) || labels.includes(p))
  const steps = [...stages.keys()].filter((s) => labels.includes(s))
  const step = steps.length === 1 ? [...stages.keys()].indexOf(steps[0]) + 1 : 0
  const blocked = labels.includes('blocked')
  const done = labels.includes('done') && step === 5 && !blocked && !pr.draft
  return {
    ...pr,
    blocked,
    done,
    step,
    stage: step ? stages.get(steps[0]) : steps.length ? 'Stufe uneindeutig' : 'Ohne Stufe',
    priority: ranks.length === 1 ? ranks[0] : ranks.length ? 'Konflikt' : 'Ohne',
    rank: ranks.length === 1 ? priorities.indexOf(ranks[0]) : 4
  }
}

function row(pr, repo) {
  const status = [
    pr.blocked && 'Blockiert',
    pr.draft && 'Entwurf auf GitHub',
    pr.done && 'Merge-bereit'
  ].filter(Boolean)
  const names = pr.assignees.map((a) => '@' + escape(a.login)).join(', ') || 'Nicht zugewiesen'
  const bars = Array.from({ length: 5 }, (_, i) => (i < pr.step ? '<i class="filled"></i>' : '<i></i>')).join(
    ''
  )
  return `<tr data-priority="${pr.priority}" data-stage="${pr.step}" data-blocked="${pr.blocked}">
    <td><span class="rank r${pr.rank}">${pr.priority}</span></td>
    <td><a href="https://github.com/${repo}/pull/${pr.number}">${escape(pr.title)}</a>
    <div class="meta">#${pr.number}${pr.user ? ' · von @' + escape(pr.user.login) : ''}${status.map((s) => `<b class="${s === 'Blockiert' ? 'blocked' : ''}">${s}</b>`).join('')}</div></td>
    <td><div class="stage">${pr.stage}</div><div class="bars" aria-hidden="true">${bars}</div></td>
    <td class="names">${names}</td>
    <td><time datetime="${pr.updated_at}">${day.format(new Date(pr.updated_at))}</time></td></tr>`
}

export function render(input, name, now = new Date()) {
  const repo = v.parse(repository, name)
  const pages = v.parse(v.array(v.array(pull)), input)
  const items = [...new Map(pages.flat().map((pr) => [pr.number, describe(pr)])).values()].sort(
    (a, b) => a.rank - b.rank || b.updated_at.localeCompare(a.updated_at) || b.number - a.number
  )
  const metrics = [
    ['Offen', items.length],
    ['P0 und P1', items.filter((p) => p.rank < 2).length],
    ['Blockiert', items.filter((p) => p.blocked).length],
    ['Im Review', items.filter((p) => p.step === 5).length],
    ['Merge-bereit', items.filter((p) => p.done).length]
  ]
  const fields = {
    repo,
    date: day.format(now) + ' · ' + now.toISOString().slice(11, 16) + ' UTC',
    metrics: metrics.map(([label, count]) => `<div><dt>${label}</dt><dd>${count}</dd></div>`).join(''),
    stages: [...stages.values()].map((s, i) => `<option value="${i + 1}">${s}</option>`).join(''),
    rows: items.map((pr) => row(pr, repo)).join('\n'),
    count: String(items.length)
  }
  return readFileSync(new URL('page.html', import.meta.url), 'utf8').replace(
    /{{(\w+)}}/g,
    (_, key) => fields[key]
  )
}

if (import.meta.main) {
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
  const repo = v.parse(
    repository,
    process.env.GITHUB_REPOSITORY ||
      gh('repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner').trim()
  )
  const path = `repos/${repo}/pulls?state=open&sort=created&direction=asc&per_page=100`
  const html = render(JSON.parse(gh('api', '--paginate', '--slurp', path)), repo)
  mkdirSync('dist/pr-report', { recursive: true })
  writeFileSync('dist/pr-report/index.html', html)
  console.log('dist/pr-report/index.html')
}
