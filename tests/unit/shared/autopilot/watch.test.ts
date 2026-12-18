import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '@src/shared/autopilot/config'
import { autopilotQueue, type AutopilotQueue } from '@src/shared/autopilot/queue'
import type { UnattendedStartOutcome } from '@src/shared/autopilot/unattended-start'
import {
  afterStart,
  keptFailures,
  PAUSE_AFTER_FAILURES,
  readAutopilotMemory,
  resumed,
  stillSettling,
  stillWaiting,
  ticketsToStart,
  unknownState,
  unlistedWorktrees,
  watchState,
  type AutopilotMemory,
  type FailedStart,
  type SettlingStart,
  type WatchFacts
} from '@src/shared/autopilot/watch'
import type { SessionId } from '@src/shared/brands'
import type { WorktreeView } from '@src/shared/git/worktrees'
import type { Session } from '@src/shared/session'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { sid } from '@tests/fakes/session-id'
import { feature, session, ticket as buildTicket } from '../../builders'

/** Das leere Gedächtnis des Wächters. */
const EMPTY_MEMORY: AutopilotMemory = { streak: 0, failures: [] }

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

const on: AutopilotConfig = { ...DEFAULT_AUTOPILOT, on: true }

function queueOf(
  tickets: Ticket[],
  { worktrees = [], sessions = [] }: { worktrees?: View[]; sessions?: Session[] } = {}
): AutopilotQueue {
  return autopilotQueue({
    workflow,
    autopilot: DEFAULT_AUTOPILOT,
    features: [feature({ id: 'f', path: '.scratch/f', title: 'f' })],
    tickets,
    worktrees,
    sessions
  })
}

function facts(queue: AutopilotQueue, more: Partial<WatchFacts> = {}): WatchFacts {
  return {
    queue,
    config: on,
    memory: EMPTY_MEMORY,
    starting: new Set(),
    settling: [],
    running: new Set(),
    ...more
  }
}

const failed = (number: string, fields: Partial<FailedStart> = {}): FailedStart => ({
  ticket: path(number),
  reason: 'start-failed',
  at: 100,
  ...fields
})

const refused = (
  fields: Partial<Extract<UnattendedStartOutcome, { reason: string }>> = {}
): UnattendedStartOutcome => ({
  reason: 'start-failed',
  worktree: '/wt/f-01',
  output: 'kaputt',
  ...fields
})

const running = (...ids: string[]): Set<SessionId> => new Set(ids.map((id) => sid(id)))

describe('Gleichzeitigkeit (Q8)', () => {
  const three = queueOf([ticket('01'), ticket('02'), ticket('03')])

  it('startet ab Werk ein Ticket, das vorderste der Warteschlange', () => {
    expect(ticketsToStart(facts(three))).toEqual([path('01')])
  })

  it('startet bis zur eingestellten Gleichzeitigkeit', () => {
    expect(ticketsToStart(facts(three, { config: { ...on, concurrency: 2 } }))).toEqual([path('01'), path('02')])
  })

  it('startet nichts, solange alle Plätze mit laufenden Sessions belegt sind', () => {
    expect(ticketsToStart(facts(three, { config: { ...on, concurrency: 2 }, running: running('a', 'b') }))).toEqual([])
  })

  it('zählt laufende Starts, gerade gestartete Sessions und freigehaltene Plätze als belegt', () => {
    const settling: SettlingStart[] = [{ ticket: path('09'), sessionId: sid('neu'), until: 1_000 }]
    const busy = facts(three, { config: { ...on, concurrency: 3 }, starting: new Set([path('08')]), settling })
    expect(ticketsToStart(busy)).toEqual([path('01')])
    expect(ticketsToStart({ ...busy, reserved: 1 })).toEqual([])
  })

  it('hält nie mehr als 4 Plätze, auch bei einer größeren Zahl', () => {
    const many = queueOf(['01', '02', '03', '04', '05', '06'].map((number) => ticket(number)))
    expect(ticketsToStart(facts(many, { config: { ...on, concurrency: 9 } }))).toHaveLength(4)
  })
})

describe('Aus, angehalten, nichts abholbar (Q14, Q20, Q28)', () => {
  const one = queueOf([ticket('01')])

  it('startet nichts, wenn der Autopilot aus ist', () => {
    expect(ticketsToStart(facts(one, { config: DEFAULT_AUTOPILOT }))).toEqual([])
  })

  it('startet nichts, wenn er angehalten hat', () => {
    const memory: AutopilotMemory = { ...EMPTY_MEMORY, paused: { reason: 'start-failures', at: 5 } }
    expect(ticketsToStart(facts(one, { memory }))).toEqual([])
  })

  it('startet nichts ohne abholbares Ticket', () => {
    expect(ticketsToStart(facts(queueOf([ticket('01', { stage: 'build' })])))).toEqual([])
  })

  it('startet nichts ohne gültige Auslöserspalte', () => {
    const queue = { ...one, trigger: { kind: 'none', reason: 'no-target' } as const }
    expect(ticketsToStart(facts(queue))).toEqual([])
  })
})

describe('Ausgenommene Tickets', () => {
  const two = queueOf([ticket('01'), ticket('02')])

  it('startet ein Ticket nie zweimal, solange sein Start läuft', () => {
    expect(ticketsToStart(facts(two, { starting: new Set([path('01')]), config: { ...on, concurrency: 2 } }))).toEqual([
      path('02')
    ])
  })

  it('startet ein gerade gestartetes Ticket nicht noch einmal, bis es beansprucht erscheint', () => {
    const settling: SettlingStart[] = [{ ticket: path('01'), sessionId: sid('neu'), until: 1_000 }]
    expect(
      ticketsToStart(facts(two, { settling, running: running('neu'), config: { ...on, concurrency: 2 } }))
    ).toEqual([path('02')])
  })

  it('startet ein Ticket, dessen Start scheiterte, nie selbst, auch mit Worktree in der Auslöserspalte (Q13, Q24)', () => {
    const queue = queueOf([ticket('01'), ticket('02')], { worktrees: [worktreeOf('01')] })
    expect(queue.pickable[0]).toEqual({ ticket: ticket('01'), worktree: '/wt/f-01' })
    const memory = { ...EMPTY_MEMORY, failures: [failed('01', { worktree: '/wt/f-01' })] }
    expect(ticketsToStart(facts(queue, { memory }))).toEqual([path('02')])
  })

  it('nimmt auch ein Ticket aus, dessen Start vor dem Worktree scheiterte', () => {
    const memory = { ...EMPTY_MEMORY, failures: [failed('01', { reason: 'no-template' })] }
    expect(ticketsToStart(facts(two, { memory }))).toEqual([path('02')])
  })
})

describe('Gerade gestartet', () => {
  const settling: SettlingStart[] = [{ ticket: path('01'), sessionId: sid('neu'), until: 1_000 }]

  it('bleibt, solange das Ticket noch abholbar oder hängengeblieben aussieht', () => {
    expect(stillSettling(settling, queueOf([ticket('01')]), 500)).toEqual(settling)
    const stuck = queueOf([ticket('01', { stage: 'build' })], { worktrees: [worktreeOf('01')] })
    expect(stuck.stuck).toHaveLength(1)
    expect(stillSettling(settling, stuck, 500)).toEqual(settling)
  })

  it('endet, sobald das Ticket mit lebender Session beansprucht erscheint und die Session gelistet ist', () => {
    const neu = session({ id: 'neu', status: 'running', location: 'background', worktree: '/wt/f-01' })
    const claimed = queueOf([ticket('01', { stage: 'build', sessions: ['neu'] })], {
      worktrees: [worktreeOf('01')],
      sessions: [neu]
    })
    expect(claimed.claimed).toHaveLength(1)
    expect(stillSettling(settling, claimed, 500, { sessions: [neu] })).toEqual([])
  })

  it('bleibt, solange die Liste die Session nicht nennt, auch wenn das Board das Ticket schon beansprucht sieht', () => {
    const other = session({ id: 'andere', status: 'running', location: 'background', worktree: '/wt/f-01' })
    const claimed = queueOf([ticket('01', { stage: 'build' })], { worktrees: [worktreeOf('01')], sessions: [other] })
    expect(claimed.claimed).toHaveLength(1)
    expect(stillSettling(settling, claimed, 500, { sessions: [other] })).toEqual(settling)
  })

  it('endet spätestens nach seiner Frist', () => {
    expect(stillSettling(settling, queueOf([ticket('01')]), 1_000)).toEqual([])
  })

  it('endet, wenn seine Session gelistet war und aus der Liste verschwindet', () => {
    // Gelistet, aber das Ticket steht in keiner Liste (etwa gerade nicht auf dem Board): Es bleibt, gemerkt als gelistet.
    const listed = stillSettling(settling, queueOf([]), 500, {
      sessions: [session({ id: 'neu', location: 'background' })]
    })
    expect(listed).toEqual([{ ...settling[0], listed: true }])
    // Danach nennt die Liste sie nicht mehr: Nichts läuft mehr, das Ticket ist wieder abholbar.
    expect(stillSettling(listed, queueOf([ticket('01')]), 600, { sessions: [] })).toEqual([])
    // Nie gelistet: Es bleibt bis zur Frist (die Liste kennt eine frische Session oft noch nicht).
    expect(stillSettling(settling, queueOf([ticket('01')]), 600, { sessions: [] })).toEqual(settling)
  })

  it('endet, wenn Git frisch bestätigt, dass der Worktree des Tickets aufgeräumt ist, und die Liste die Session nicht nennt', () => {
    const pickable = queueOf([ticket('01')])
    expect(stillSettling(settling, pickable, 600, { gone: [path('01')] })).toEqual([])
    expect(unlistedWorktrees([], pickable, settling)).toEqual([path('01')])
    // Nennt die Liste die Session, entscheidet sie, nicht Git.
    const neu = session({ id: 'neu', location: 'background' })
    expect(stillSettling(settling, pickable, 600, { sessions: [neu], gone: [path('01')] })).toHaveLength(1)
  })

  it('endet auch, wenn seine Session gelistet ist und frei wartet (hängengeblieben)', () => {
    const free = session({ id: 'neu', status: 'free', location: 'background', worktree: '/wt/f-01' })
    const stuck = queueOf([ticket('01', { stage: 'build' })], { worktrees: [worktreeOf('01')], sessions: [free] })
    expect(stuck.stuck).toHaveLength(1)
    expect(stillSettling(settling, stuck, 500, { sessions: [free] })).toEqual([])
  })
})

describe('Gescheiterte Starts merken (Q13, Q14, Q33)', () => {
  it('merkt Ursache, Zeit, Ausgabe und Worktree am Ticket', () => {
    const memory = afterStart(EMPTY_MEMORY, path('01'), refused({ failure: 'cli-failed', launched: true }), {
      now: 7,
      manual: false
    })
    expect(memory).toEqual({
      streak: 1,
      failures: [
        {
          ticket: path('01'),
          reason: 'start-failed',
          at: 7,
          output: 'kaputt',
          worktree: '/wt/f-01',
          failure: 'cli-failed',
          launched: true
        }
      ]
    })
  })

  it('vergisst eine ausstehende Übernahme erst bei bestätigter Entfernung des Worktrees', () => {
    const failures = [failed('01', { worktree: '/wt/f-01', copyPending: true })]
    const since = { seenSince: 200 }
    expect(keptFailures(failures, queueOf([]), since)).toEqual(failures)
    const queue = queueOf([ticket('01')])
    expect(keptFailures(failures, queue, { ...since, gone: [path('01')] })).toEqual([])
  })

  it('ersetzt den älteren gescheiterten Start desselben Tickets', () => {
    const before = { ...EMPTY_MEMORY, failures: [failed('01'), failed('02')] }
    const memory = afterStart(before, path('01'), refused({ reason: 'prepare-failed' }), { now: 9, manual: true })
    expect(memory.failures.map(({ ticket, reason, at }) => [ticket, reason, at])).toEqual([
      [path('02'), 'start-failed', 100],
      [path('01'), 'prepare-failed', 9]
    ])
  })

  it(`hält nach ${PAUSE_AFTER_FAILURES} gescheiterten Starts hintereinander an, mit Grund`, () => {
    let memory = EMPTY_MEMORY
    for (const [index, number] of ['01', '02'].entries()) {
      memory = afterStart(memory, path(number), refused(), { now: index, manual: false })
      expect(memory.paused).toBeUndefined()
    }
    memory = afterStart(memory, path('03'), refused(), { now: 42, manual: false })
    expect(memory.paused).toEqual({ reason: 'start-failures', at: 42 })
    expect(memory.streak).toBe(3)
  })

  it('beginnt die Reihe nach einem gelungenen Start von vorn und vergisst den Fehlstart des Tickets', () => {
    const before = { streak: 2, failures: [failed('01'), failed('02')] }
    const memory = afterStart(
      before,
      path('01'),
      { sessionId: sid('s'), worktree: '/wt/f-01' },
      {
        now: 1,
        manual: false
      }
    )
    expect(memory).toEqual({ streak: 0, failures: [failed('02')] })
  })

  it('zählt „Erneut starten“ nicht zu den Fehlstarts und hebt „angehalten“ nicht auf (Q36)', () => {
    const paused: AutopilotMemory = { streak: 3, paused: { reason: 'start-failures', at: 1 }, failures: [failed('01')] }
    const again = afterStart(paused, path('01'), refused(), { now: 2, manual: true })
    expect(again.streak).toBe(3)
    expect(again.paused).toEqual({ reason: 'start-failures', at: 1 })
    const success = afterStart(
      paused,
      path('01'),
      { sessionId: sid('s'), worktree: '/wt' },
      {
        now: 3,
        manual: true
      }
    )
    expect(success).toEqual({ streak: 3, paused: { reason: 'start-failures', at: 1 }, failures: [] })
  })

  it('zählt einen Start ohne offenes Fenster nicht als Fehlstart', () => {
    expect(afterStart(EMPTY_MEMORY, path('01'), { reason: 'no-window' }, { now: 1, manual: false })).toBe(EMPTY_MEMORY)
  })

  it('setzt „Fortsetzen“ Reihe und Anhalten zurück, die gescheiterten Tickets bleiben', () => {
    const paused: AutopilotMemory = { streak: 3, paused: { reason: 'start-failures', at: 1 }, failures: [failed('01')] }
    expect(resumed(paused)).toEqual({ streak: 0, failures: [failed('01')] })
  })
})

describe('Gescheiterte Starts vergessen', () => {
  const since = { seenSince: 1_000 }

  it('behält einen gescheiterten Start, solange das Ticket mit Worktree in der Auslöserspalte steht', () => {
    const queue = queueOf([ticket('01')], { worktrees: [worktreeOf('01')] })
    expect(keptFailures([failed('01', { worktree: '/wt/f-01' })], queue, since)).toHaveLength(1)
  })

  it('behält ihn, wenn das Ticket hängengeblieben ist', () => {
    const queue = queueOf([ticket('01', { stage: 'build' })], { worktrees: [worktreeOf('01')] })
    expect(keptFailures([failed('01', { worktree: '/wt/f-01' })], queue, since)).toHaveLength(1)
  })

  it('vergisst ihn, sobald Git bestätigt, dass sein Worktree aufgeräumt ist, und das Ticket wieder abholbar wäre (Q37)', () => {
    const failures = [failed('01', { worktree: '/wt/f-01' })]
    expect(unlistedWorktrees(failures, queueOf([ticket('01')]))).toEqual([path('01')])
    expect(keptFailures(failures, queueOf([ticket('01')]), { ...since, gone: [path('01')] })).toEqual([])
  })

  it('behält ihn, solange Git das nicht bestätigt: Die Worktrees melden ihn vielleicht nur noch nicht', () => {
    expect(keptFailures([failed('01', { worktree: '/wt/f-01' })], queueOf([ticket('01')]), since)).toHaveLength(1)
  })

  it('behält einen Fehlstart, dessen eigene Session in der Auslöserspalte lebt (launched, link-failed, Q76)', () => {
    const queue = queueOf([ticket('01')], {
      worktrees: [worktreeOf('01')],
      sessions: [session({ id: 's', status: 'running', location: 'background', worktree: '/wt/f-01' })]
    })
    expect(queue.held).toEqual([expect.objectContaining({ reason: 'live' })])
    const own = failed('01', { reason: 'link-failed', worktree: '/wt/f-01', launched: true, sessionId: sid('s') })
    expect(keptFailures([own], queue, since)).toEqual([own])
    expect(keptFailures([failed('01', { worktree: '/wt/f-01' })], queue, since)).toEqual([])
  })

  it('behält ihn, solange die Worktrees den neuen Worktree noch nicht melden', () => {
    const waiting = [{ ticket: path('01'), until: 2_000 }]
    expect(
      keptFailures([failed('01', { worktree: '/wt/f-01' })], queueOf([ticket('01')]), { ...since, waiting })
    ).toHaveLength(1)
  })

  it('wartet auf den Worktree, bis die Warteschlange das Ticket mit ihm sieht, höchstens bis zur Frist', () => {
    const waiting = [{ ticket: path('01'), until: 2_000 }]
    expect(stillWaiting(waiting, queueOf([ticket('01')]), 1_500)).toEqual(waiting)
    expect(stillWaiting(waiting, queueOf([ticket('01')], { worktrees: [worktreeOf('01')] }), 1_500)).toEqual([])
    expect(stillWaiting(waiting, queueOf([ticket('01')]), 2_000)).toEqual([])
  })

  it('behält einen Fehlstart ohne Worktree, solange das Ticket abholbar ist', () => {
    expect(keptFailures([failed('01', { reason: 'no-template' })], queueOf([ticket('01')]), since)).toHaveLength(1)
  })

  it('vergisst ihn, sobald am Ticket eine Session lebt', () => {
    const queue = queueOf([ticket('01', { stage: 'build', sessions: ['s'] })], {
      worktrees: [worktreeOf('01')],
      sessions: [session({ id: 's', status: 'running', location: 'background' })]
    })
    expect(keptFailures([failed('01', { worktree: '/wt/f-01', launched: true })], queue, since)).toEqual([])
  })

  it('vergisst ihn, wenn das Ticket in keiner Liste mehr steht', () => {
    expect(
      keptFailures([failed('01')], queueOf([ticket('01', { status: 'resolved', stage: 'closed' })]), since)
    ).toEqual([])
  })

  it('behält Fehlstarts, die die Warteschlange noch nicht sehen konnte, und unlesbare Tickets', () => {
    const empty = queueOf([])
    expect(keptFailures([failed('01', { at: 1_000 })], empty, since)).toHaveLength(1)
    expect(keptFailures([failed('02')], empty, { seenSince: 1_000, unreadable: [path('02')] })).toHaveLength(1)
  })
})

describe('Gespeicherter Stand des Wächters', () => {
  it('liest Reihe, Anhalten und gescheiterte Starts', () => {
    const stored = {
      streak: 3,
      paused: { reason: 'start-failures', at: 5 },
      failures: [failed('01', { output: 'x', affected: ['npm ci'] })]
    }
    expect(readAutopilotMemory(stored)).toEqual(stored)
  })

  it('lässt eine leere oder zu lange Liste der Befehle oder Dateien weg, den Start nicht (Q82)', () => {
    const tooMany = Array.from({ length: 51 }, (_, at) => `datei-${at}`)
    const stored = { failures: [failed('01', { affected: [] }), failed('02', { affected: tooMany })] }
    expect(readAutopilotMemory(stored).failures).toEqual([failed('01'), failed('02')])
  })

  it('fällt ohne Datei auf den leeren Stand zurück', () => {
    expect(readAutopilotMemory(undefined)).toEqual(EMPTY_MEMORY)
  })

  it('lässt ungültige Teile weg, einen ungültigen Start allein', () => {
    const stored = {
      streak: -1,
      paused: { reason: 'müde', at: 1 },
      failures: [failed('01'), { ticket: path('02'), reason: 'unbekannt', at: 1 }, 'kaputt']
    }
    expect(readAutopilotMemory(stored)).toEqual({ streak: 0, failures: [failed('01')] })
  })
})

describe('Stand für den Dialog', () => {
  it('nennt hängengebliebene und gescheiterte Tickets mit Ursache, die übrigen nach Liste', () => {
    const queue = queueOf(
      [
        ticket('01'),
        ticket('02'),
        ticket('03', { stage: 'build' }),
        ticket('04', { type: 'research' }),
        ticket('05', { stage: 'build', sessions: ['s'] })
      ],
      {
        worktrees: [worktreeOf('01'), worktreeOf('03'), worktreeOf('05')],
        sessions: [session({ id: 's', status: 'running', location: 'background', worktree: '/wt/f-05' })]
      }
    )
    const memory = { ...EMPTY_MEMORY, failures: [failed('01', { worktree: '/wt/f-01' })] }
    const state = watchState(facts(queue, { memory, running: running('s'), config: { ...on, concurrency: 2 } }))
    expect(state).toEqual({
      known: true,
      on: true,
      concurrency: 2,
      running: 1,
      trigger: { kind: 'set', column: 'ready' },
      starting: [],
      pickable: [{ ticket: path('02') }],
      held: [{ ticket: path('04'), reason: 'type' }],
      claimed: [{ ticket: path('05'), worktree: '/wt/f-05' }],
      stuck: [
        { ticket: path('03'), worktree: '/wt/f-03' },
        { ticket: path('01'), worktree: '/wt/f-01', failed: failed('01', { worktree: '/wt/f-01' }) }
      ]
    })
  })

  it('zeigt hängengebliebene Tickets auch aus Features außerhalb der Auswahl (Q51)', () => {
    const queue = autopilotQueue({
      workflow,
      autopilot: { ...DEFAULT_AUTOPILOT, scope: { kind: 'picked', features: ['g'], epics: [] } },
      features: [feature({ id: 'f', path: '.scratch/f', title: 'f' })],
      tickets: [ticket('01', { stage: 'build' }), ticket('02')],
      worktrees: [worktreeOf('01')],
      sessions: []
    })
    const state = watchState(facts(queue))
    expect(state.stuck).toEqual([{ ticket: path('01'), worktree: '/wt/f-01' }])
    expect(state.pickable).toEqual([])
  })

  it('zeigt ein Ticket, das gerade startet, nicht als gescheitert', () => {
    const queue = queueOf([ticket('01')], { worktrees: [worktreeOf('01')] })
    const memory = { ...EMPTY_MEMORY, failures: [failed('01', { worktree: '/wt/f-01' })] }
    const state = watchState(facts(queue, { memory, starting: new Set([path('01')]) }))
    expect(state.stuck).toEqual([])
    expect(state.starting).toEqual([path('01')])
  })

  it('zeigt ein gerade gelungenes Ticket nicht als hängengeblieben, solange seine Session nicht gelistet ist', () => {
    const queue = queueOf([ticket('01', { stage: 'build' })], { worktrees: [worktreeOf('01')] })
    const settling = [{ ticket: path('01'), sessionId: sid('neu'), until: 1_000 }]
    expect(queue.stuck).toHaveLength(1)
    expect(watchState(facts(queue, { settling })).stuck).toEqual([])
  })

  it('nennt vor dem ersten vollständigen Bild nur Schalter, Anhalten und die gemerkten Fehlstarts', () => {
    const memory: AutopilotMemory = { streak: 3, paused: { reason: 'start-failures', at: 1 }, failures: [failed('01')] }
    expect(unknownState(on, memory, new Set())).toEqual({
      known: false,
      on: true,
      paused: { reason: 'start-failures', at: 1 },
      concurrency: 1,
      running: 0,
      trigger: undefined,
      starting: [],
      pickable: [],
      held: [],
      claimed: [],
      stuck: [{ ticket: path('01'), failed: failed('01') }]
    })
  })
})
