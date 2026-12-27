import { describe, expect, it } from 'vitest'
import { pullRequestOf, refLabels, shortHash } from '@src/renderer/src/git-bar/commit-labels'
import { changeGroups, commitFileRows, splitPath } from '@src/renderer/src/git-bar/file-rows'
import type { WorkingChange } from '@src/shared/git/working-changes'

const change = (path: string, rest: Partial<WorkingChange>): WorkingChange => ({
  path,
  from: null,
  change: 'modified',
  staging: 'unstaged',
  staged: null,
  unstaged: null,
  ...rest
})

describe('Datei-Zeilen der Git-Leiste (git/06)', () => {
  it('trennt Ordner und Name; ein neuer Ordner behält seinen Strich', () => {
    expect(splitPath('src/a/b.ts')).toEqual({ folder: 'src/a', name: 'b.ts' })
    expect(splitPath('readme.md')).toEqual({ folder: '', name: 'readme.md' })
    expect(splitPath('neu/ordner/')).toEqual({ folder: 'neu', name: 'ordner/' })
  })

  it('Konflikte zuerst, eine teils vorgemerkte Datei in beiden Gruppen, neue Dateien gelesen statt verglichen', () => {
    const groups = changeGroups([
      change('a.txt', { staging: 'partly', staged: { added: 1, deleted: 0 }, unstaged: { added: 2, deleted: 1 } }),
      change('neu.txt', { change: 'untracked' }),
      change('streit.md', { change: 'conflict' }),
      change('alt.md', { change: 'renamed', from: 'früher.md', staging: 'staged', staged: { added: 0, deleted: 0 } })
    ])
    expect(groups.conflicts.map(({ target }) => target)).toEqual([{ kind: 'unstaged', path: 'streit.md', from: null }])
    expect(groups.staged.map(({ target, lines }) => [target, lines])).toEqual([
      [
        { kind: 'staged', path: 'a.txt', from: null },
        { added: 1, deleted: 0 }
      ],
      [
        { kind: 'staged', path: 'alt.md', from: 'früher.md' },
        { added: 0, deleted: 0 }
      ]
    ])
    expect(groups.unstaged.map(({ target, lines }) => [target, lines])).toEqual([
      [
        { kind: 'unstaged', path: 'a.txt', from: null },
        { added: 2, deleted: 1 }
      ],
      [{ kind: 'untracked', path: 'neu.txt', from: null }, null]
    ])
  })

  it('die Dateien eines Commits öffnen ihren Diff gegen den ersten Elter', () => {
    const rows = commitFileRows({
      hash: 'h'.repeat(40),
      files: [{ path: 'x/y.ts', from: null, change: 'added', added: 3, deleted: 0 }]
    })
    expect(rows).toEqual([
      {
        key: `${'h'.repeat(40)}:x/y.ts`,
        path: 'x/y.ts',
        folder: 'x',
        name: 'y.ts',
        change: 'added',
        lines: { path: 'x/y.ts', from: null, change: 'added', added: 3, deleted: 0 },
        target: { kind: 'commit', hash: 'h'.repeat(40), path: 'x/y.ts', from: null }
      }
    ])
  })
})

describe('Namen eines Commits im Verlauf (git/06)', () => {
  it('ein Pull-Request-Merge zeigt Nummer und Branch', () => {
    expect(pullRequestOf('Merge pull request #54 from MichaelKayos/worktree-app')).toEqual({
      number: '#54',
      branch: 'worktree-app'
    })
    expect(pullRequestOf('Merge pull request #7 from ada/feature/karte')).toEqual({
      number: '#7',
      branch: 'feature/karte'
    })
    expect(pullRequestOf('Merge branch main')).toBeUndefined()
  })

  it('ohne den aktuellen Branch; HEAD und Upstream erkennbar', () => {
    expect(refLabels(['main', 'origin/main', 'tag: v1'], 'main', 'origin/main')).toEqual([
      { name: 'origin/main', kind: 'upstream' },
      { name: 'tag: v1', kind: 'other' }
    ])
    expect(refLabels(['HEAD'], null, null)).toEqual([{ name: 'HEAD', kind: 'head' }])
    expect(shortHash('0123456789abcdef')).toBe('0123456')
  })
})
