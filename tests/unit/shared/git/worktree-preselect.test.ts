import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/worktree-preselect.json'
import type { WorktreeOwner, WorktreeState } from '../../../../src/shared/git/worktrees'
import {
  preselectWorktree,
  sessionInWorktree,
  type WorktreeSubject
} from '../../../../src/shared/git/worktree-preselect'
import type { SessionLocation, SessionStatus } from '../../../../src/shared/session'

/** Die Vorauswahl als Wort wie in der Tabelle. */
function word(found: ReturnType<typeof preselectWorktree>): string {
  return found.kind === 'existing' ? found.path : found.kind
}

describe('Vorauswahl beim Start (fixtures/git/worktree-preselect.json)', () => {
  it.each(table.preselect)('$name', ({ subject, worktrees, preferNew, available, expected }) => {
    const views = worktrees.map((one) => ({
      ...one,
      owner: one.owner as WorktreeOwner,
      state: one.state as WorktreeState | null
    }))
    expect(word(preselectWorktree(subject as WorktreeSubject, views, { preferNew, available }))).toBe(expected)
  })
})

describe('Rückfrage bei einer Session im gewählten Worktree (fixtures/git/worktree-preselect.json)', () => {
  it.each(table.busy)('$name', ({ path, sessions, expected }) => {
    const typed = sessions.map((one) => ({
      ...one,
      status: one.status as SessionStatus,
      location: one.location as SessionLocation
    }))
    expect(sessionInWorktree(path, typed)?.id ?? null).toBe(expected)
  })
})
