import { describe, expect, it } from 'vitest'
import { canCommit, cleanMessage, stagedCount, stagePaths, unstagePaths } from '@src/renderer/src/git-bar/commit-rules'
import { changeGroups } from '@src/renderer/src/git-bar/file-rows'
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

const changes = [
  change('a.txt', { staging: 'partly' }),
  change('b.txt', { staging: 'staged' }),
  change('neu.txt', { change: 'untracked' }),
  change('streit.md', { change: 'conflict' }),
  change('alt.md', { change: 'renamed', from: 'früher.md', staging: 'staged' })
]
const facts = { message: 'Fix', staged: 1, hasHead: true, busy: false }

describe('Regeln für Vormerken und Commit (git-integration/05)', () => {
  it('zählt vorgemerkte Dateien, auch teils vorgemerkte, ohne Konflikte und neue', () => {
    expect(stagedCount(changes)).toBe(3)
    expect(stagedCount([])).toBe(0)
  })

  it('＋ trifft je Zeile die ganze Datei; − nimmt bei Umbenennung auch den alten Namen zurück', () => {
    const groups = changeGroups(changes)
    expect(stagePaths(groups.unstaged)).toEqual(['a.txt', 'neu.txt'])
    expect(unstagePaths(groups.staged)).toEqual(['a.txt', 'b.txt', 'alt.md', 'früher.md'])
  })

  it('Commit nur mit Nachricht und vorgemerkten Dateien, nicht während einer Aktion', () => {
    expect(canCommit(facts)).toBe(true)
    expect(canCommit({ ...facts, message: '  \n ' })).toBe(false)
    expect(canCommit({ ...facts, staged: 0 })).toBe(false)
    expect(canCommit({ ...facts, busy: true })).toBe(false)
  })

  it('die Nachricht ohne Rand; leer bleibt ohne Auftrag', () => {
    expect(cleanMessage('  Fix\n\nText  \n')).toBe('Fix\n\nText')
    expect(cleanMessage(' \n')).toBeUndefined()
  })
})
