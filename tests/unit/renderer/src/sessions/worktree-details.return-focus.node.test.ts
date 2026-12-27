import { describe, expect, it } from 'vitest'
import { MORE_ROWS, returningPath, returnRow, type ListedFile } from '@src/renderer/src/sessions/worktree-details'
import type { WorktreeDiffTarget } from '@src/shared/git/worktree-diff'

// Zurück aus dem Diff einer Datei: welche Zeile den Fokus bekommt (worktree-management/30, 34).

const target: WorktreeDiffTarget = {
  worktree: '/repo.worktrees/a',
  comparison: { kind: 'uncommitted' },
  path: 'src/b.ts'
}
const file = (path: string): ListedFile => ({ path, from: null, change: 'modified', added: 1, deleted: 0 })

describe('Rückkehr aus dem Diff', () => {
  it('gilt nur für eine sichtbare Liste, aus der der Diff kam', () => {
    const mine = () => true
    expect(returningPath(target, false, mine)).toBe('src/b.ts')
    expect(returningPath(target, true, mine)).toBeUndefined()
    expect(returningPath(target, false, () => false)).toBeUndefined()
    expect(returningPath(undefined, false, mine)).toBeUndefined()
  })

  it('findet die Zeile und lässt die Liste über sie hinaus wachsen, wenn sie dahinter steht', () => {
    const rows = ['a', 'b', 'c'].map(file)
    expect(returnRow(rows, 'b', 20)).toEqual({ index: 1, limit: 20 })
    expect(returnRow(rows, 'c', 2)).toEqual({ index: 2, limit: 2 + MORE_ROWS })
    expect(returnRow(rows, 'fehlt', 2)).toEqual({ index: -1, limit: 2 })
  })
})
