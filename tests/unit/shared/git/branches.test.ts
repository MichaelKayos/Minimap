import { describe, expect, it } from 'vitest'
import { localBranchesOf, remoteBranchesOf, upstreamTrackOf, worktreeNameOf } from '@src/shared/git/branches'

const ok = (stdout: string) => ({ stdout, exitCode: 0 })

describe('upstreamTrackOf', () => {
  it('liest voraus und zurück sprachunabhängig aus trackshort und den Zahlen in track', () => {
    expect(upstreamTrackOf('', '')).toEqual({ ahead: 0, behind: 0 })
    expect(upstreamTrackOf('=', '')).toEqual({ ahead: 0, behind: 0 })
    expect(upstreamTrackOf('>', '[ahead 3]')).toEqual({ ahead: 3, behind: 0 })
    expect(upstreamTrackOf('>', '[voraus 4]')).toEqual({ ahead: 4, behind: 0 })
    expect(upstreamTrackOf('<', '[behind 2]')).toEqual({ ahead: 0, behind: 2 })
    expect(upstreamTrackOf('<', '[hinterher 5]')).toEqual({ ahead: 0, behind: 5 })
    expect(upstreamTrackOf('<>', '[ahead 2, behind 7]')).toEqual({ ahead: 2, behind: 7 })
    expect(upstreamTrackOf('<>', '[voraus 1, hinterher 9]')).toEqual({ ahead: 1, behind: 9 })
    expect(upstreamTrackOf('', '[gone]')).toEqual({ ahead: 0, behind: 0 })
  })
})

describe('worktreeNameOf', () => {
  it('nimmt den letzten Ordnernamen aus Unix- und Windows-Pfaden', () => {
    expect(worktreeNameOf('')).toBeNull()
    expect(worktreeNameOf('/repo/.claude/worktrees/git-integration-11')).toBe('git-integration-11')
    expect(worktreeNameOf('/repo/wt/alpha/')).toBe('alpha')
    expect(worktreeNameOf('C:\\Projekte\\minimap-wt')).toBe('minimap-wt')
  })
})

describe('localBranchesOf', () => {
  it('liest lokale Branches mit aktuellem Branch, Upstream, voraus/zurück, Zeit und Worktree', () => {
    const stdout = [
      '*\x00refs/heads/main\x00origin/main\x00>\x00[ahead 2]\x001700000100\x00/repo',
      ' \x00refs/heads/feature/a\x00origin/feature/a\x00<>\x00[ahead 1, behind 3]\x001700000200\x00',
      ' \x00refs/heads/feature/wt\x00\x00\x00\x001700000050\x00/repo/.claude/worktrees/wt-1',
      ' \x00refs/heads/local-only\x00\x00\x00\x001700000010\x00'
    ].join('\n')

    expect(localBranchesOf(ok(stdout))).toEqual([
      {
        name: 'main',
        current: true,
        upstream: 'origin/main',
        ahead: 2,
        behind: 0,
        time: 1700000100_000,
        worktree: null
      },
      {
        name: 'feature/a',
        current: false,
        upstream: 'origin/feature/a',
        ahead: 1,
        behind: 3,
        time: 1700000200_000,
        worktree: null
      },
      {
        name: 'feature/wt',
        current: false,
        upstream: null,
        ahead: 0,
        behind: 0,
        time: 1700000050_000,
        worktree: 'wt-1'
      },
      {
        name: 'local-only',
        current: false,
        upstream: null,
        ahead: 0,
        behind: 0,
        time: 1700000010_000,
        worktree: null
      }
    ])
  })

  it('liefert leer bei leerer Ausgabe und undefined bei Fehler oder kaputter Zeile', () => {
    expect(localBranchesOf(ok(''))).toEqual([])
    expect(localBranchesOf({ reason: 'missing' })).toBeUndefined()
    expect(localBranchesOf({ stdout: '', exitCode: 128 })).toBeUndefined()
    expect(localBranchesOf(ok('zu-wenig-felder'))).toBeUndefined()
    expect(localBranchesOf(ok(' \x00refs/tags/v1\x00\x00\x00\x001700000000\x00'))).toBeUndefined()
    expect(localBranchesOf(ok(' \x00refs/heads/main\x00\x00\x00\x00keine-zahl\x00'))).toBeUndefined()
  })
})

describe('remoteBranchesOf', () => {
  it('liest Branches auf origin, erkennt den Standard-Branch aus HEAD und lässt HEAD aus der Liste', () => {
    const stdout = [
      'refs/remotes/origin/HEAD\x00refs/remotes/origin/main\x001700000500\x00Ada\x00Start',
      'refs/remotes/origin/main\x00\x001700000500\x00Ada\x00Start',
      'refs/remotes/origin/feature/one\x00\x001700000400\x00Grace\x00Neuer Knopf'
    ].join('\n')

    expect(remoteBranchesOf(ok(stdout))).toEqual({
      defaultRemote: 'main',
      remote: [
        { name: 'main', time: 1700000500_000, author: 'Ada', subject: 'Start' },
        { name: 'feature/one', time: 1700000400_000, author: 'Grace', subject: 'Neuer Knopf' }
      ]
    })
  })

  it('liefert leere Liste ohne Standard-Branch, wenn origin fehlt oder leer ist', () => {
    expect(remoteBranchesOf(ok(''))).toEqual({ defaultRemote: null, remote: [] })
  })

  it('liefert undefined bei Fehler oder unlesbarer Ausgabe', () => {
    expect(remoteBranchesOf({ reason: 'failed' })).toBeUndefined()
    expect(remoteBranchesOf({ stdout: '', exitCode: 1 })).toBeUndefined()
    expect(remoteBranchesOf(ok('refs/remotes/origin/main\0zu-wenig'))).toBeUndefined()
    expect(remoteBranchesOf(ok('refs/remotes/origin/main\0\0keine-zahl\0Ada\0Text'))).toBeUndefined()
  })
})
