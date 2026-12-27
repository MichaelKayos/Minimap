/** Beispieldaten: vier PRs aus Azure DevOps mit verschiedenen Ständen der Checks und einer von GitHub. */
import type { ClickdummyData } from '@clickdummy/kit'
import { contract } from '@src/shared/contract'
import type { PrPlatform } from '@src/shared/pr-platform'
import type { PrInspection, PullRequest } from '@src/shared/pull-requests'

const head = '4f1c2ab'.padEnd(40, '0')
const base = '90be771'.padEnd(40, '0')

const pr = (
  title: string,
  branch: string,
  platform: Pick<PrPlatform, 'kind' | 'number' | 'author'> & Partial<PrPlatform>,
  more: Partial<PullRequest> = {}
): PullRequest => ({
  id: `${platform.kind}-${platform.number}`,
  title,
  description: 'Der Export fragt nach Beginn und Ende.',
  stage: null,
  assignees: [],
  branch,
  base: 'main',
  worktree: null,
  contextId: null,
  platform: { repository: 'nordlicht/Kundenportal/portal', url: '', draft: false, head, labels: [], ...platform },
  merged: false,
  closed: false,
  blockers: [],
  tickets: [],
  favorite: false,
  notes: [],
  approval: null,
  local: false,
  ...more
})
const azure = 'azure-devops'
const items: PullRequest[] = [
  pr('Zeitraum für den Export wählen', 'feature/export-zeitraum', { kind: azure, number: 482, author: 'Kim Berger' }),
  pr('Umlaute im CSV-Export', 'fix/umlaute', { kind: azure, number: 479, author: 'Jo Lindner', draft: true }),
  pr('Summen im Export runden', 'fix/summen', { kind: azure, number: 471, author: 'Jo Lindner' }),
  pr('Export per E-Mail', 'feature/export-mail', { kind: azure, number: 468, author: 'Kim Berger' }),
  pr('Hilfeseite überarbeiten', 'docs/hilfe', {
    kind: 'github',
    number: 41,
    author: 'jo',
    repository: 'beispiel/portal',
    url: 'https://github.com/beispiel/portal/pull/41'
  })
]

const inspection: PrInspection = {
  head,
  base,
  dirty: false,
  diff: [
    '--- a/src/export.ts',
    '+++ b/src/export.ts',
    '@@ -12,2 +12,2 @@',
    '-export function rows(all: Invoice[]) {',
    '+export function rows(all: Invoice[], from: Date, to: Date) {'
  ].join('\n'),
  commits: ['4f1c2ab Zeitraum im Export', '1d03e9c Auswahl für Beginn und Ende'],
  checks: [],
  comments: ['Jo Lindner · Bitte das Ende einschließen'],
  description: 'Der Export fragt nach Beginn und Ende.\n\n- Vorgabe ist der laufende Monat.',
  login: 'Kim Berger'
}
const passed: Partial<PrInspection> = {
  checks: [
    { name: 'Pflicht-Build', state: 'passed', required: true },
    { name: 'sonar/quality-gate', state: 'passed' }
  ],
  checksPassed: true
}
const byId: Record<string, Partial<PrInspection>> = {
  [`${azure}-482`]: {
    checks: [
      { name: 'Pflicht-Build', state: 'passed', required: true },
      { name: 'Minimum number of reviewers', state: 'running', required: true },
      { name: 'Work item linking', state: 'failed', required: false },
      { name: 'Comment requirements', state: 'not-applicable', required: true },
      { name: 'Integrationstests', state: 'stale' },
      { name: 'sonar/quality-gate', state: 'unknown' }
    ],
    checksPassed: false
  },
  [`${azure}-479`]: passed,
  [`${azure}-471`]: { checksPassed: false },
  [`${azure}-468`]: { ...passed, diff: '', commits: [], diffMissing: true },
  'github-41': {
    checks: [
      { name: 'Linux', state: 'passed' },
      { name: 'Windows', state: 'running' }
    ],
    checksPassed: false
  }
}

export const data: ClickdummyData = (sample) => {
  const syncedAt = new Date(2026, 11, 24, 10, 40).getTime()
  sample.answer(contract.pullRequests.list, () => ({
    value: { items, invalid: 0, revision: 1, login: 'Kim Berger', syncedAt, platform: azure }
  }))
  sample.answer(contract.pullRequests.inspect, ({ id, local }) =>
    local ? { reason: 'no-diff' } : { value: { ...inspection, ...byId[id] } }
  )
}
