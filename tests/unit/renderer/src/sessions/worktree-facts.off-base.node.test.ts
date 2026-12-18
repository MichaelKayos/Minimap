import { describe, expect, it } from 'vitest'
import { worktreeFactWords } from '@src/renderer/src/sessions/worktree-facts'

/** Im Kopf der Ansicht eines Worktrees steht jedes Wort einzeln (worktree-management/18, Q39). */
describe('Faktenwörter, wenn der Hauptordner nicht auf der Basis steht', () => {
  it('„zusammengeführt in <basis>“ und „Hauptordner auf <branch>“ als zwei Wörter', () => {
    const words = worktreeFactWords({ state: { kind: 'merged' }, base: 'main', offBase: { mainBranch: 'feature-x' } })
    expect(words.map(({ text }) => text)).toEqual(['zusammengeführt in main', 'Hauptordner auf feature-x'])
  })
})
