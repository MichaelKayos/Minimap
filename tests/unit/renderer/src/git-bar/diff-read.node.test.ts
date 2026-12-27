import { describe, expect, it } from 'vitest'
import { diffReadOf, diffShown, sameDiffAnswer } from '@src/renderer/src/git-bar/diff-read'

// Was ein Feld mit Diff aus der Antwort macht (git/06, worktree-management/30).

const patch = '@@ -1,2 +1,3 @@\n a\n-b\n+c\n+d\n'
const answer = { ok: true as const, patch, truncated: false, path: 'a.ts' }

describe('Stand eines Diff-Feldes', () => {
  it('liest den Patch in Zeilen und zählt sie; ein Grund steht ohne Zeilen da', () => {
    const read = diffReadOf(answer)
    expect(read).toMatchObject({ kind: 'read', answer })
    expect(diffShown(read)).toMatchObject({ answer, counts: { added: 2, removed: 1 }, truncated: false })
    expect(diffShown(read).reason).toBeUndefined()
    const failed = diffReadOf<typeof answer, 'missing'>({ ok: false, reason: 'missing' })
    expect(diffShown(failed)).toEqual({
      answer: undefined,
      view: undefined,
      counts: undefined,
      truncated: false,
      reason: 'missing'
    })
  })

  it('nennt die Kürzung und zeigt vor der ersten Antwort nichts', () => {
    expect(diffShown(diffReadOf({ ...answer, truncated: true })).truncated).toBe(true)
    expect(diffShown(undefined)).toMatchObject({ answer: undefined, reason: undefined, truncated: false })
  })

  it('erkennt dieselbe Antwort nur gegen einen gelesenen Stand', () => {
    const read = diffReadOf(answer)
    expect(sameDiffAnswer(read, { ...answer })).toBe(true)
    expect(sameDiffAnswer(read, { ...answer, patch: '@@ -1 +1 @@\n-a\n+b\n' })).toBe(false)
    expect(sameDiffAnswer(undefined, answer)).toBe(false)
    expect(sameDiffAnswer(diffReadOf<typeof answer, 'missing'>({ ok: false, reason: 'missing' }), answer)).toBe(false)
  })
})
