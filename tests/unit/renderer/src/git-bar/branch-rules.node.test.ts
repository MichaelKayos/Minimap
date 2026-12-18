import { describe, expect, it } from 'vitest'
import type { LocalBranch } from '@src/shared/git/branches'
import type { Stash } from '@src/shared/git/stashes'
import {
  branchSyncText,
  findSwitchStash,
  isValidNewBranchName,
  localDeleteBlock,
  sortLocalBranches,
  trackingLocalBranch
} from '@src/renderer/src/git-bar/branch-rules'

const branch = (overrides: Partial<LocalBranch> & { name: string }): LocalBranch => ({
  current: false,
  upstream: null,
  ahead: 0,
  behind: 0,
  time: 1_000,
  worktree: null,
  ...overrides
})

const stash = (overrides: Partial<Stash> = {}): Stash => ({
  index: 0,
  hash: 'a'.repeat(40),
  untracked: null,
  branch: 'main',
  message: 'Minimap: Wechsel von main',
  time: 1_000,
  ...overrides
})

describe('branch-rules (git-integration/11)', () => {
  it('sortiert den aktuellen Branch zuerst und danach absteigend nach Zeit', () => {
    const list = [
      branch({ name: 'alt', time: 100 }),
      branch({ name: 'neu', time: 500 }),
      branch({ name: 'main', current: true, time: 200 })
    ]
    expect(sortLocalBranches(list).map((item) => item.name)).toEqual(['main', 'neu', 'alt'])
  })

  it('formatiert voraus und zurück zum Upstream', () => {
    expect(branchSyncText({ ahead: 0, behind: 0 })).toBe('')
    expect(branchSyncText({ ahead: 2, behind: 0 })).toBe('↑2')
    expect(branchSyncText({ ahead: 0, behind: 3 })).toBe('↓3')
    expect(branchSyncText({ ahead: 2, behind: 3 })).toBe('↑2 ↓3')
  })

  it('sperrt Löschen für den ausgecheckten Branch und Branches in einem Worktree', () => {
    expect(localDeleteBlock(branch({ name: 'main', current: true }))).toBe('Ausgecheckt')
    expect(localDeleteBlock(branch({ name: 'wt', worktree: 'alpha' }))).toBe('In Worktree alpha')
    expect(localDeleteBlock(branch({ name: 'feature/x' }))).toBeUndefined()
  })

  it('findet den lokalen Branch, der origin/<name> folgt', () => {
    const local = [
      branch({ name: 'main', upstream: 'origin/main' }),
      branch({ name: 'lokal-x', upstream: 'origin/feature/x' })
    ]
    expect(trackingLocalBranch(local, 'feature/x')?.name).toBe('lokal-x')
    expect(trackingLocalBranch(local, 'nur-remote')).toBeUndefined()
  })

  it('prüft neue Branch-Namen gegen leere Eingaben und unsichere Ref-Namen', () => {
    expect(isValidNewBranchName('feature/neu')).toBe(true)
    expect(isValidNewBranchName('  feature/neu  ')).toBe(true)
    expect(isValidNewBranchName('')).toBe(false)
    expect(isValidNewBranchName('   ')).toBe(false)
    expect(isValidNewBranchName('--force')).toBe(false)
    expect(isValidNewBranchName('a..b')).toBe(false)
  })

  it('findet beim Zurückwechseln den passenden automatischen Wechsel-Stash', () => {
    const list = [
      stash({ index: 0, branch: 'other', message: 'Minimap: Wechsel von other' }),
      stash({ index: 1, branch: 'main', message: 'Hand-Stash' }),
      stash({ index: 2, branch: 'main', message: 'Minimap: Wechsel von main' })
    ]
    expect(findSwitchStash(list, 'main')?.index).toBe(2)
    expect(findSwitchStash(list, 'missing')).toBeUndefined()
  })
})
