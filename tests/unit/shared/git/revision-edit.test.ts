import { it, expect } from 'vitest'
import { revisionArgs, revisions } from '@src/shared/git/revision-edit'
const head = 'a'.repeat(40)
const start = { head, branch: 'main' }
it('akzeptiert nur volle Ziel-IDs und keine Optionen oder Pfade außerhalb des Repositories', () => {
  for (const operation of revisions) {
    expect(revisionArgs({ ...start, operation, target: 'HEAD~1' })).toBeUndefined()
    expect(revisionArgs({ ...start, operation, target: head })).toContain(head)
  }
  for (const operation of ['branch', 'tag'] as const) {
    expect(revisionArgs({ ...start, operation, target: head, name: '--force' })).toBeUndefined()
    expect(revisionArgs({ ...start, operation, target: head, name: 'v1' })).toContain('v1')
  }
  expect(revisionArgs({ ...start, operation: 'rename', name: 'test' })).toContain('-m')
  expect(revisionArgs({ ...start, operation: 'rename', name: '--all' })).toBeUndefined()
  expect(revisionArgs({ ...start, operation: 'stash-files', paths: ['../private'] })).toBeUndefined()
  expect(revisionArgs({ ...start, operation: 'stash-files', paths: ['a', 'b'] })?.slice(-3)).toEqual(['--', 'a', 'b'])
})
it('bietet Überspringen nur für geeignete laufende Vorgänge an', () => {
  expect(revisionArgs({ ...start, operation: 'resume', process: 'merge', step: 'skip' })).toBeUndefined()
  expect(revisionArgs({ ...start, operation: 'resume', process: 'rebase', step: 'skip' })?.slice(-2)).toEqual([
    'rebase',
    '--skip'
  ])
})
