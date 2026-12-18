import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT, type AutopilotConfig, type AutopilotScope } from '@src/shared/autopilot/config'
import { autopilotQueue, type AutopilotQueue } from '@src/shared/autopilot/queue'
import {
  keptFailures,
  stillWaiting,
  ticketsToStart,
  watchState,
  type AutopilotMemory,
  type FailedStart,
  type WatchFacts
} from '@src/shared/autopilot/watch'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { feature, session, ticket as buildTicket } from '../../builders'

/** Das leere Gedächtnis des Wächters. */
const EMPTY_MEMORY: AutopilotMemory = { streak: 0, failures: [] }

/** Gescheiterte Starts außerhalb der Auswahl (always-on-agents Q57, präzisiert Q51). */

const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)

const path = (number: string): string => `.scratch/f/issues/${number}-t.md`

/** Ein freigegebener `task` in „Bereit“ im Feature `f`. */
const ticket = (number: string, fields: Parameters<typeof buildTicket>[0] = {}): Ticket =>
  buildTicket({ path: path(number), feature: 'f', number, title: `T${number}`, stage: 'ready', ...fields })

type View = Pick<WorktreeView, 'path' | 'owner' | 'state' | 'since'>
const worktreeOf = (number: string): View => ({
  path: `/wt/f-${number}`,
  owner: { kind: 'ticket', feature: 'f', number },
  state: { kind: 'clean' },
  since: 1
})

const elsewhere: AutopilotScope = { kind: 'picked', features: ['g'], epics: [] }
const on: AutopilotConfig = { ...DEFAULT_AUTOPILOT, on: true }

function queueOf(
  tickets: Ticket[],
  {
    worktrees = [],
    sessions = [],
    scope = elsewhere,
    sunset = false
  }: { worktrees?: View[]; sessions?: Session[]; scope?: AutopilotScope; sunset?: boolean } = {}
): AutopilotQueue {
  return autopilotQueue({
    workflow,
    autopilot: { ...DEFAULT_AUTOPILOT, scope },
    features: [feature({ id: 'f', path: '.scratch/f', title: 'f', sunset })],
    tickets,
    worktrees,
    sessions
  })
}

const failed = (number: string, fields: Partial<FailedStart> = {}): FailedStart => ({
  ticket: path(number),
  reason: 'start-failed',
  at: 100,
  ...fields
})

function facts(queue: AutopilotQueue, failures: FailedStart[]): WatchFacts {
  return {
    queue,
    config: on,
    memory: { ...EMPTY_MEMORY, failures },
    starting: new Set(),
    settling: [],
    running: new Set()
  }
}

const since = { seenSince: 1_000 }

describe('Gescheiterter Start, dessen Feature nicht ausgewählt ist (Q57)', () => {
  const withWorktree = failed('01', { worktree: '/wt/f-01' })

  it('führt Tickets nicht ausgewählter Features aus der Auslöserspalte unter `unpicked`, nie zum Abholen', () => {
    const blocked = ticket('02', { blockedBy: ['09'] })
    const queue = queueOf([ticket('01'), blocked], { worktrees: [worktreeOf('01')] })
    expect(queue.unpicked).toEqual([
      { ticket: ticket('01'), worktree: '/wt/f-01' },
      { ticket: blocked, reason: 'blocked' }
    ])
    expect([queue.pickable, queue.held]).toEqual([[], []])
  })

  it('behält den Fehlstart mit Worktree', () => {
    const queue = queueOf([ticket('01')], { worktrees: [worktreeOf('01')] })
    expect(keptFailures([withWorktree], queue, since)).toEqual([withWorktree])
  })

  it('behält den Fehlstart ohne Worktree', () => {
    const early = failed('01', { reason: 'no-template' })
    expect(keptFailures([early], queueOf([ticket('01')]), since)).toEqual([early])
  })

  it('zeigt ihn unter „Hängengeblieben“ mit Grund, holt ihn aber nicht', () => {
    const queue = queueOf([ticket('01')], { worktrees: [worktreeOf('01')] })
    const state = watchState(facts(queue, [withWorktree]))
    expect(state.stuck).toEqual([{ ticket: path('01'), worktree: '/wt/f-01', failed: withWorktree }])
    expect(state.pickable).toEqual([])
    expect(ticketsToStart(facts(queue, [withWorktree]))).toEqual([])
  })

  it('startet ihn nach erneuter Auswahl nicht still neu, er bleibt hängengeblieben', () => {
    const queue = queueOf([ticket('01')], { worktrees: [worktreeOf('01')], scope: { kind: 'all' } })
    expect(keptFailures([withWorktree], queue, since)).toEqual([withWorktree])
    expect(ticketsToStart(facts(queue, [withWorktree]))).toEqual([])
    expect(watchState(facts(queue, [withWorktree])).stuck).toEqual([
      { ticket: path('01'), worktree: '/wt/f-01', failed: withWorktree }
    ])
  })

  it('vergisst ihn wie in der Auswahl, sobald sein Worktree aufgeräumt ist (Q37)', () => {
    expect(keptFailures([withWorktree], queueOf([ticket('01')]), { ...since, gone: [path('01')] })).toEqual([])
  })

  it('vergisst ihn wie in der Auswahl, sobald am Ticket eine Session lebt', () => {
    const queue = queueOf([ticket('01', { sessions: ['s'] })], {
      worktrees: [worktreeOf('01')],
      sessions: [session({ id: 's', status: 'running', location: 'background' })]
    })
    expect(keptFailures([withWorktree], queue, since)).toEqual([])
  })

  it('behält ihn, wenn das Ticket zurückgehalten wäre, etwa blockiert', () => {
    const queue = queueOf([ticket('01', { blockedBy: ['09'] })], { worktrees: [worktreeOf('01')] })
    expect(keptFailures([withWorktree], queue, since)).toEqual([withWorktree])
  })

  it('sieht den neuen Worktree auch außerhalb der Auswahl', () => {
    const waiting = [{ ticket: path('01'), until: 2_000 }]
    expect(stillWaiting(waiting, queueOf([ticket('01')], { worktrees: [worktreeOf('01')] }), 1_500)).toEqual([])
  })

  it('lässt eingestellte Features weiter ganz weg', () => {
    const queue = queueOf([ticket('01')], { worktrees: [worktreeOf('01')], sunset: true })
    expect(keptFailures([withWorktree], queue, since)).toEqual([])
    expect(watchState(facts(queue, [withWorktree])).stuck).toEqual([])
  })
})

describe('Gescheitert und blockiert (Q61)', () => {
  const blockedTicket = ticket('01', { blockedBy: ['09'] })
  const withWorktree = failed('01', { worktree: '/wt/f-01' })

  it('steht unter „Blockiert“, nicht unter „Hängengeblieben“, auch außerhalb der Auswahl', () => {
    const queue = queueOf([blockedTicket], { worktrees: [worktreeOf('01')] })
    const state = watchState(facts(queue, [withWorktree]))
    expect(state.held).toEqual([{ ticket: path('01'), reason: 'blocked' }])
    expect(state.stuck).toEqual([])
  })

  it('in der Auswahl ebenso', () => {
    const queue = queueOf([blockedTicket], { worktrees: [worktreeOf('01')], scope: { kind: 'all' } })
    const state = watchState(facts(queue, [withWorktree]))
    expect(state.held).toEqual([{ ticket: path('01'), reason: 'blocked' }])
    expect(state.stuck).toEqual([])
  })

  it('ohne Fehlstart zeigt der Dialog ein blockiertes Ticket außerhalb der Auswahl nicht', () => {
    const queue = queueOf([blockedTicket], { worktrees: [worktreeOf('01')] })
    expect(watchState(facts(queue, [])).held).toEqual([])
  })
})
