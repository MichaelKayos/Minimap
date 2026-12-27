import { expect, it } from 'vitest'
import * as v from 'valibot'
import { feature, ticket, session } from '@tests/unit/builders'
import { config } from './workflow/board.testutil'
import { projectGraph } from '@src/shared/project-graph'
import { mapDataSchema } from '@src/shared/project-map'
import { pullRequestSchema } from '@src/shared/pull-requests'

const day = 86_400_000
function source(): Parameters<typeof projectGraph>[0] {
  return {
    board: {
      features: [feature({ ideas: ['ideen/01', 'ideen/99'] })],
      tickets: [ticket({ sessions: ['a'] }), ticket({ number: '02', status: 'resolved' })]
    },
    config,
    ideas: [
      { id: 'ideen/01', title: 'Idee', description: '', status: 'offen' },
      { id: 'ideen/02', title: 'Erledigt', description: '', status: 'verworfen' }
    ],
    sessions: [
      session({ id: 'a', providerId: 'claude', status: 'running' }),
      session({ id: 'b', providerId: 'codex', status: 'free', startedFrom: 'a' }),
      session({ id: 'c', providerId: 'gemini', status: 'needs-you', replaces: ['b'] }),
      session({ id: 'd', providerId: 'ollama', worktree: '/tree', status: 'ended', lastActivity: 2 * day })
    ],
    worktrees: [
      {
        path: '/tree',
        branch: 'minimap/alpha/01-a',
        base: 'main',
        owner: { kind: 'ticket', feature: 'alpha', number: '01' },
        since: 0,
        state: { kind: 'ahead', commits: 2 }
      }
    ],
    runs: [],
    prs: {
      syncedAt: 11,
      items: [
        v.parse(pullRequestSchema, {
          id: 'a',
          title: 'PR',
          description: '',
          owner: null,
          branch: 'minimap/alpha/01-a',
          base: 'main',
          worktree: null,
          contextId: null,
          stage: null,
          platform: null,
          merged: false,
          closed: false,
          blockers: [],
          tickets: [],
          favorite: false,
          notes: [],
          approval: null,
          local: true
        })
      ]
    },
    days: 30,
    now: 31 * day,
    unassigned: 'Ohne Ticket',
    forkOf: (id) => (id === 'd' ? 'c' : undefined)
  }
}
it('führt vier Anbieter ohne Transkript und belegt jede Beziehung bis zum Pull Request', () => {
  const input = source()
  const result = projectGraph(input)
  expect(v.is(mapDataSchema, result)).toBe(true)
  expect(result.nodes.filter((row) => row.stage === 'session').map((row) => row.provider)).toEqual([
    'claude',
    'codex',
    'gemini',
    'ollama'
  ])
  expect(result.nodes.find((n) => n.id === 'session:d')).toMatchObject({
    ticket: 'alpha/01',
    from: { session: 'session:c', how: 'fork' }
  })
  expect(result.nodes.find((n) => n.id === 'feature:alpha')).toMatchObject({
    ideas: ['idea:ideen/01', 'idea:ideen/99']
  })
  expect(result.edges?.map((e) => e.source).sort()).toEqual(
    ['ideas', 'folder', 'sessions', 'started', 'successor', 'fork', 'worktree', 'branch', 'branch'].sort()
  )
  expect(projectGraph({ ...input, sessions: [...input.sessions].reverse() })).toEqual(result)
})
it('faltet Erledigtes und blendet eine beendete Session erst nach 30 Tagen aus', () => {
  const input = source()
  const data = projectGraph(input)
  expect(data.folded).toEqual({ 'feature:alpha': 1 })
  expect(data.dropped).toBe(1)
  expect(data.nodes.some((n) => n.id === 'session:d')).toBe(true)
  const old = { ...input, now: 33 * day }
  expect(projectGraph(old).nodes.some((n) => n.id === 'session:d')).toBe(false)
  expect(projectGraph({ ...old, days: 0 }).nodes.map((n) => n.id)).toEqual(
    expect.arrayContaining(['session:d', 'alpha/02', 'idea:ideen/02'])
  )
})

it('trennt nicht zugeordnete Sessions von uneindeutigen IDs und unbekannten Zuständen', () => {
  const input = source()
  const tree = input.worktrees[0]!
  const result = projectGraph({
    ...input,
    sessions: [session({ id: 'c' }), session({ id: 'c' }), session({ id: 'frei', status: 'free' })],
    worktrees: [{ ...tree, branch: null, state: null, owner: { kind: 'feature', feature: 'alpha' } }]
  })
  expect(result.nodes.some((row) => row.id === 'session:c')).toBe(false)
  expect(result.nodes.find((row) => row.id === 'session:frei')).toMatchObject({ ticket: 'group:unassigned' })
  expect(result.nodes.find((row) => row.id === 'worktree:/tree')).toMatchObject({ state: 'unknown' })
  expect(result.edges).toContainEqual({ from: 'feature:alpha', to: 'worktree:/tree', source: 'branch' })
})
it('markiert lokale PR-Daten ohne Abfragezeit als unbestätigt', () => {
  const input = source()
  const pr = input.prs!.items[0]!
  const result = projectGraph({
    ...input,
    prs: {
      syncedAt: null,
      items: [
        { ...pr, closed: true, worktree: '/tree' },
        { ...pr, id: 'b', merged: true }
      ]
    }
  })
  expect(result.nodes.find((n) => n.id === 'pr:a')).toMatchObject({ state: 'closed', stale: true })
  expect(result.nodes.find((n) => n.id === 'pr:b')).toMatchObject({ state: 'merged' })
})
