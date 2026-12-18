import { it, expect } from 'vitest'
import { ticketWorktrees, changeSummary } from '@src/shared/git/ticket-changes'
import { sessionLookup } from '@src/shared/workflow/board'
import { session, ticket } from '@tests/unit/builders'

const owner = { kind: 'ticket', number: '1', feature: 'alpha' } as const
const tree = { path: '/a', owner, since: 20, branch: 'test', base: 'main', state: null }
it('verbindet Besitz, Ticketkopie und frühere Session-IDs, neueste zuerst, ohne bloße Feature-Treffer', () => {
  const find = sessionLookup([session({ id: 'neu', replaces: ['alt'], worktree: '/b' })])
  const other = { ...tree, owner: { kind: 'feature' as const, feature: 'alpha' } }
  const trees = [
    tree,
    { ...other, path: '/b', since: 23 },
    { ...other, path: '/c', since: 10 },
    { ...tree, path: '/weg', state: { kind: 'missing' as const } },
    { ...other, path: '/anders' }
  ]
  const sources = ticketWorktrees(ticket({ sessions: ['alt'], worktree: '/c' }), trees, find)
  expect(sources.map((t) => t.path)).toEqual(['/b', '/a', '/c'])
})
const file = { path: 'a', from: null, added: 3, deleted: 1, change: 'modified' } as const
const open = { path: 'b', from: null, change: 'modified', staging: 'unstaged' } as const
const details = { head: 'abc', files: [file], fileCount: 1, uncommitted: [open] }
it('zählt offene und committete Zeilen der angezeigten Vergleiche, jeden Pfad einmal', () => {
  const counts = { added: 1, deleted: 2 }
  expect(changeSummary(details, new Map([['b', counts]]))).toEqual({ files: 2, added: 4, deleted: 3 })
  expect(changeSummary({ ...details, uncommitted: [{ ...open, path: 'a' }] }, new Map([['a', counts]]))).toEqual({
    files: 1,
    added: 4,
    deleted: 3
  })
})
it('nennt die Ursache bei fehlenden oder gekürzten Grundlagen und offenen Ordnern', () => {
  expect(changeSummary({ ...details, files: null })).toEqual({ reason: 'unknown-base' })
  expect(changeSummary({ ...details, head: null })).toEqual({ reason: 'unknown-base' })
  for (const patch of [
    { fileCount: 2 },
    { uncommitted: null },
    { uncommitted: [{ ...open, path: 'neu/' }] },
    { files: [{ ...file, added: null }] }
  ])
    expect(changeSummary({ ...details, ...patch })).toEqual({ reason: 'incomplete' })
  expect(changeSummary(details)).toEqual({ reason: 'incomplete' })
  expect(changeSummary({ ...details, files: [], fileCount: 0, uncommitted: [] })).toEqual({
    files: 0,
    added: 0,
    deleted: 0
  })
})
