import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-holds.json'
import { heldBack, sessionHold, worktreeHolds, type HeldSession } from '@src/shared/git/worktree-holds'
import { sid, sids } from '@tests/fakes/session-id'

describe('Wie eine Session den Worktree hält (fixtures/git/worktree-holds.json)', () => {
  it.each(table.hold)('$name', ({ session, expected }) => {
    expect(sessionHold({ id: sid('s'), ...session } as HeldSession) ?? null).toBe(expected)
  })
})

describe('Darf der Hauptprozess weiter? (fixtures/git/worktree-holds.json)', () => {
  it.each(table.heldBack)('$name', ({ holds, confirmed, expected }) => {
    expect(heldBack({ ...holds, ending: sids(...holds.ending) }, sids(...confirmed))).toBe(expected)
  })
})

describe('Was einen Worktree hält', () => {
  it('zählt freie Sessions zum Beenden, die übrigen laufenden und Starts als sperrend, beendete nicht', () => {
    const sessions: HeldSession[] = [
      { id: sid('frei'), status: 'free', location: 'background' },
      { id: sid('arbeitet'), status: 'running', location: 'app' },
      { id: sid('beendet'), status: 'ended', location: 'nowhere' }
    ]
    expect(worktreeHolds(sessions, 2, 1)).toEqual({ ending: sids('frei'), sessions: 2, terminals: 2 })
  })
})
