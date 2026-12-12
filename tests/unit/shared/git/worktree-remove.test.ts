import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-remove.json'
import { removeOffer, removeRefusal, type RemoveFacts } from '@src/shared/git/worktree-remove'
import type { WorktreeState } from '@src/shared/git/worktrees'

describe('Angebot „Worktree entfernen …“ (fixtures/git/worktree-remove.json)', () => {
  it.each(table.offer)('$name', ({ state, expected, ...given }) => {
    expect(removeOffer(state as WorktreeState | null, given)).toBe(expected)
  })
})

describe('Prüfung vor dem Entfernen (fixtures/git/worktree-remove.json)', () => {
  it.each(table.refusal)('$name', ({ facts, expected }) => {
    expect(removeRefusal(facts as RemoveFacts) ?? null).toBe(expected)
  })
})
