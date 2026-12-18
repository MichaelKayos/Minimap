import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-step.json'
import { heldBy, worktreeOffers, worktreeStep, type Held, type WorktreeStepId } from '@src/shared/git/worktree-step'
import { stateFacts } from '@src/shared/git/worktree-state-facts'
import type { TicketProgress } from '@src/shared/git/worktree-preselect'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { SessionStatus } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'

type Case = {
  name: string
  view: Pick<WorktreeView, 'state'> & Partial<WorktreeView>
  ticket?: TicketProgress
  sessions?: SessionStatus[]
  terminals?: number
  facts: unknown
  step: WorktreeStepId | null
  held?: Held
}

const cases = (table.cases as Case[]).map(({ view, sessions = [], terminals = 0, ...rest }) => {
  const worktree = { branch: 'minimap/board/12-a', base: 'main', ...view }
  const running = sessions.map((status, at) => ({ id: sid(`s${at}`), status, location: 'background' as const }))
  return { ...rest, worktree, offers: worktreeOffers(worktree, running, terminals) }
})

describe('Schritt je Zustand (worktree-management/28, Q43, Q45, Q46; fixtures/git/worktree-step.json)', () => {
  it.each(cases)('$name', ({ worktree, offers, ticket, step }) => {
    expect(worktreeStep(worktree, offers, ticket) ?? null).toBe(step)
  })

  it.each(cases.filter(({ step }) => step))('$name: was den Schritt sperrt', ({ offers, step, held }) => {
    expect(heldBy(step!, offers)).toEqual(held)
  })
})

describe('Angaben zum Zustand in fester Reihenfolge (fixtures/git/worktree-step.json)', () => {
  it.each(cases)('$name', ({ worktree, ticket, facts }) => {
    expect(stateFacts(worktree, ticket)).toEqual(facts)
  })

  it('vor dem ersten Lesen: unbekannt', () => {
    expect(stateFacts(undefined, undefined)).toEqual([{ kind: 'unknown' }])
  })
})

describe('Was eine Aktion sperrt', () => {
  it('nur gesperrte Aktionen, andere Einträge nie', () => {
    const running = [{ id: sid('a'), status: 'running' as const, location: 'app' as const }]
    const offers = worktreeOffers({ state: { kind: 'clean' }, branch: 'b' }, running, 0)
    expect(heldBy('worktree-remove', offers)).toEqual({ sessions: 1, terminals: 0 })
    expect(heldBy('worktree-clean-up', offers)).toBeUndefined()
    expect(heldBy('worktree-copy-path', offers)).toBeUndefined()
  })
})
