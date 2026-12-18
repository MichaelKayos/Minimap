import { describe, expect, it } from 'vitest'
import { gitPaneOf, worktreePreviewOf } from '@src/renderer/src/frame/pane-views'
import type { PaneId } from '@src/shared/pane'

const pane = 'p2' as PaneId

describe('worktreePreviewOf: die Datei aus einem Worktree in einem Feld (infrastructure/24)', () => {
  it('zeigt die Kopie eines Tickets beschreibbar, mit eigenem Schlüssel', () => {
    expect(worktreePreviewOf({ kind: 'ticketCopy', path: 'a.md', worktree: '/w' })).toEqual({
      kind: 'ticketCopy',
      path: 'a.md',
      worktree: '/w',
      worktreeFile: false,
      key: 'copy:/w:a.md'
    })
  })

  it('zeigt eine Worktree-Datei zum Lesen, mit eigenem Schlüssel', () => {
    expect(worktreePreviewOf({ kind: 'worktreeFile', path: 'a.md', worktree: '/w' })).toMatchObject({
      worktreeFile: true,
      key: 'worktree:/w:a.md'
    })
  })

  it('gibt nichts für andere Inhalte und ein leeres Feld', () => {
    expect(worktreePreviewOf({ kind: 'file', path: 'a.md' })).toBeUndefined()
    expect(worktreePreviewOf(undefined)).toBeUndefined()
  })
})

describe('gitPaneOf: was ein Feld aus Git zeigt (infrastructure/24)', () => {
  it('einen Diff mit Ziel und einem Schlüssel je Ziel', () => {
    const target = { kind: 'commit', hash: 'abc', path: 'a.md', from: null } as const
    expect(gitPaneOf({ kind: 'gitDiff', target }, pane)).toEqual({
      kind: 'diff',
      key: `diff:${JSON.stringify(target)}`,
      props: { pane, target }
    })
  })

  it('einen Diff aus der Ansicht eines Worktrees mit eigenem Schlüssel (worktree-management/30)', () => {
    const target = { worktree: '/w', comparison: { kind: 'uncommitted' }, path: 'a.md' } as const
    expect(gitPaneOf({ kind: 'worktreeDiff', target }, pane)).toEqual({
      kind: 'worktreeDiff',
      key: `worktree-diff:${JSON.stringify(target)}`,
      props: { pane, target }
    })
  })

  it('die Remote-Branches und sonst nichts', () => {
    expect(gitPaneOf({ kind: 'gitRemoteBranches' }, pane)).toEqual({
      kind: 'remote',
      key: 'git-remote-branches',
      props: { pane }
    })
    expect(gitPaneOf({ kind: 'file', path: 'a.md' }, pane)).toBeUndefined()
  })
})
