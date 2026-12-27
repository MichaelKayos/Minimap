import { describe, it, expect } from 'vitest'
import { repositoryHealth, provenance, fileSessions } from '@src/renderer/src/git-bar/center-health'
import { attention } from '@src/renderer/src/pull-requests/attention'
import type { Fact } from '@src/shared/work-contexts/events'
import type { PullRequest } from '@src/shared/pull-requests'
const hash = 'a'.repeat(40)
const fact: Fact = {
  key: 'commit',
  subject: hash,
  kind: 'commit',
  source: 'minimap',
  session: 's1',
  state: 'recorded',
  at: 1,
  recorded: 1,
  text: 'Commit',
  contextId: 'ctx'
}
const pr: PullRequest = {
  id: 'one',
  local: true,
  title: 'Test',
  description: '',
  assignees: [],
  stage: null,
  worktree: null,
  base: 'main',
  branch: 'topic',
  contextId: 'ctx',
  platform: {
    kind: 'github',
    head: hash,
    number: 4,
    repository: 'org/demo',
    url: '',
    labels: [],
    draft: false,
    author: 'Ada',
    signals: { ci: 'failed', requested: true, changesRequested: false, partial: false, unresolved: 2 }
  },
  closed: false,
  merged: false,
  blockers: [],
  tickets: ['ticket.md'],
  notes: [],
  sessions: ['s1', 's2'],
  favorite: false,
  approval: null
}
describe('Zuordnung und Repository-Zustand', () => {
  it('trennt eine Datei-Beobachtung vom Commit-Nachweis und vergleicht vollständige Pfade', () => {
    const change: Fact = { ...fact, kind: 'files', source: 'observed', subject: 'src\\index.ts' }
    expect(fileSessions('src/index.ts', [change, { ...change, session: 's2', state: 'discarded' }])).toEqual(['s1'])
    expect(fileSessions('index.ts', [change])).toEqual([])
    expect(provenance(hash, [change], [], []).sessions).toEqual([])
  })
  it('ordnet nur vollständige, bestätigte Commit-IDs zu und hält PR-Sessions getrennt', () => {
    const links = provenance(
      hash,
      [
        fact,
        fact,
        { ...fact, session: 's2', source: 'git' },
        { ...fact, session: 's3', state: 'discarded' },
        { ...fact, session: 's4', subject: 'git commit' }
      ],
      [pr],
      []
    )
    expect(links.sessions).toEqual(['s1'])
    expect(links.related).toEqual(['s2'])
    expect(links.contexts).toEqual(['ctx'])
    expect(provenance(hash.slice(0, 8), [fact], [], []).sessions).toEqual([])
  })
  it('unterscheidet fehlenden Upstream, Vorsprung und Divergenz und zählt einen PR einmal', () => {
    const local = [
      { name: 'a', ahead: 1, behind: 0, upstream: 'origin/a' },
      { name: 'b', ahead: 1, behind: 1, upstream: 'origin/b' },
      { name: 'c', ahead: 0, behind: 0, upstream: null }
    ].map((b) => ({ ...b, current: false, time: 1, worktree: null }))
    const health = repositoryHealth(
      { head: hash, branch: 'a', upstream: 'origin/a', changes: [] },
      { local, remote: [], defaultRemote: null },
      [],
      { items: [pr, { ...pr, id: 'closed', closed: true }], login: 'Ada', revision: 1, invalid: 0, syncedAt: 1 }
    )
    expect(health.divergent).toEqual([local[1]])
    expect(health.ahead).toEqual([local[0]])
    expect(health.noTracking).toEqual([local[2]])
    expect(health.failed).toEqual([pr])
    expect(health.reviews).toEqual([pr])
    expect(attention(pr, null)).toEqual(['requested', 'failed', 'unresolved'])
  })
  it('zählt einen Azure-PR ohne geladenen CI-Stand als unbekannt, nicht als grün oder rot', () => {
    const azure = (ci: 'unknown' | 'passed'): PullRequest => ({
      ...pr,
      id: ci,
      platform: {
        ...pr.platform!,
        kind: 'azure-devops',
        signals: { ci, requested: false, changesRequested: false, partial: true, unresolved: 0 }
      }
    })
    const items = [azure('unknown'), azure('passed')]
    const health = repositoryHealth(
      { head: hash, branch: 'a', upstream: 'origin/a', changes: [] },
      { local: [], remote: [], defaultRemote: null },
      [],
      { items, login: 'Kim', revision: 1, invalid: 0, syncedAt: 1 }
    )
    expect(health.unknown).toEqual([items[0]])
    expect(health.failed).toEqual([])
  })
})
