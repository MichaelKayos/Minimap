import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/worktrees.json'
import type { PathPlatform } from '../../../../src/shared/path-containment'
import type { WorktreeEntry } from '../../../../src/shared/git/worktree-output'
import {
  inEnvironment,
  linkedWorktrees,
  ownerOfBranch,
  worktreeName,
  worktreeRootOf,
  worktreeState,
  type WorktreeFacts
} from '../../../../src/shared/git/worktrees'

const entry = (path: string): WorktreeEntry => ({
  path,
  head: 'd7d5b1d2bdd3804e9bdae2c103695137a670671a',
  branch: 'main',
  bare: false,
  locked: false,
  prunable: false
})

describe('Worktrees nur vom Hauptordner (fixtures/git/worktrees.json)', () => {
  it.each(table.mainFolder)('$name', ({ platform, environment, entries, expected }) => {
    const linked = linkedWorktrees(entries.map(entry), environment, platform as PathPlatform)
    expect(linked?.map(({ path }) => path) ?? null).toEqual(expected)
  })

  it('ein nackter erster Eintrag ist kein Hauptordner', () => {
    const bare = { ...entry('/repos/app'), bare: true, head: null, branch: null }
    expect(linkedWorktrees([bare, entry('/repos/wt')], '/repos/app', 'posix')).toBeUndefined()
  })

  it('ohne Einträge nichts', () => {
    expect(linkedWorktrees([], '/repos/app', 'posix')).toBeUndefined()
  })
})

describe('Zuordnung einer Session zu ihrem Worktree (fixtures/git/worktrees.json)', () => {
  it.each(table.rootOf)('$name', ({ platform, cwd, roots, expected }) => {
    expect(worktreeRootOf(cwd, roots, platform as PathPlatform) ?? null).toBe(expected)
  })
})

describe('Besitzer aus dem Branch-Namen (fixtures/git/worktrees.json)', () => {
  it.each(table.owners)('$name', ({ branch, expected }) => {
    expect(ownerOfBranch(branch) ?? null).toEqual(expected)
  })
})

describe('Zustand eines Worktrees (fixtures/git/worktrees.json)', () => {
  it.each(table.states)('$name', ({ facts, expected }) => {
    expect(worktreeState(facts as WorktreeFacts)).toEqual(expected)
  })
})

describe('Name eines Worktrees', () => {
  it.each([
    ['/repos/app.worktrees/board-12', 'board-12'],
    ['C:/repos/app/.claude/worktrees/x', 'x'],
    ['C:\\repos\\wt\\', 'wt']
  ])('%s heißt %s', (path, name) => {
    expect(worktreeName(path)).toBe(name)
  })
})

describe('Gehört eine Session zur Umgebung?', () => {
  const roots = ['/repos/app.worktrees/board-12']
  it.each([
    ['im Ordner', '/repos/app/src', true],
    ['in einem Worktree neben dem Ordner', '/repos/app.worktrees/board-12/src', true],
    ['in einem fremden Ordner', '/repos/other', false]
  ])('%s', (_name, cwd, expected) => {
    expect(inEnvironment('/repos/app', cwd, roots, 'posix')).toBe(expected)
  })

  it('ohne Worktrees wie bisher', () => {
    expect(inEnvironment('/repos/app', '/repos/app.worktrees/board-12', [], 'posix')).toBe(false)
  })
})
