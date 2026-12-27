// Ein Autopilot-Lauf, dessen Session auf eine Entscheidung wartet (agent-driven-interactions/22, Q94): Die angehaltene
// Session ist frei, hält ihr Ticket aber weiter. Warteschlange und Verlauf bekommen die Sessions mit offener
// Entscheidungsanmeldung als Eingabe (`deciding`): kein *hängengeblieben*, kein Ende, das Wort *wartet auf
// Entscheidung*. Ohne Anmeldung bleibt alles wie bisher.
import { describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { autopilotQueue, type QueueInput } from '@src/shared/autopilot/queue'
import { observedRuns, type AutopilotRun, type RunObservation } from '@src/shared/autopilot/runs'
import { messages } from '@src/shared/i18n/current'
import { defaultConfig } from '@src/shared/workflow/config'
import { sid } from '@tests/fakes/session-id'
import { feature, session, ticket as buildTicket } from '../../builders'

const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const path = '.scratch/f/issues/01-t.md'
const ticket = buildTicket({ path, feature: 'f', number: '01', title: 'T01', stage: 'build', sessions: ['s-01'] })
const stopped = session({ id: 's-01', status: 'free', location: 'background', worktree: '/wt/f-01' })
const worktree = {
  path: '/wt/f-01',
  owner: { kind: 'ticket', feature: 'f', number: '01' },
  state: { kind: 'clean' },
  since: 1
} as const

function queue(fields: Partial<QueueInput> = {}) {
  return autopilotQueue({
    workflow,
    autopilot: DEFAULT_AUTOPILOT,
    features: [feature({ id: 'f', path: '.scratch/f', title: 'f' })],
    tickets: [ticket],
    worktrees: [worktree],
    sessions: [stopped],
    ...fields
  })
}

const run: AutopilotRun = { ticket: path, sessionId: sid('s-01'), worktree: '/wt/f-01', start: 100, result: 'running' }

function look(fields: Partial<RunObservation> = {}): RunObservation {
  return {
    workflow,
    tickets: [ticket],
    sessions: [stopped],
    pending: [],
    stuck: [path],
    seenSince: 1_000,
    now: 2_000,
    ...fields
  }
}

describe('Autopilot-Lauf, der auf eine Entscheidung wartet (Q94)', () => {
  it('zählt die angehaltene Session für die Warteschlange als arbeitend: nicht hängengeblieben', () => {
    const result = queue({ deciding: ['s-01'] })
    expect(result.stuck).toEqual([])
    expect(result.claimed.map((one) => one.ticket.path)).toEqual([path])
  })

  it('ohne Anmeldung bleibt die freie Session hängengeblieben wie bisher', () => {
    expect(queue().stuck.map((one) => one.ticket.path)).toEqual([path])
    expect(observedRuns([run], look())).toEqual([{ ...run, title: 'T01', result: 'stuck', end: 2_000 }])
  })

  it('zeigt den Lauf als „wartet auf Entscheidung“, ohne Ende, auch wenn die Warteschlange ihn sonst so sähe', () => {
    const [seen] = observedRuns([run], look({ deciding: ['s-01'] }))
    expect(seen).toMatchObject({ result: 'deciding' })
    expect(seen?.end).toBeUndefined()
    expect(messages().status.autopilotRun.deciding).toBeTruthy()
  })

  it('läuft nach dem Fortsetzen normal weiter und bleibt offen für die nächste Frage', () => {
    const deciding = observedRuns([run], look({ deciding: ['s-01'] }))
    const resumed = observedRuns(deciding, look({ sessions: [{ ...stopped, status: 'running' }], stuck: [] }))
    expect(resumed[0]).toMatchObject({ result: 'running' })
    expect(resumed[0]?.end).toBeUndefined()
    const asked = observedRuns(resumed, look({ deciding: ['s-01'] }))
    expect(asked[0]).toMatchObject({ result: 'deciding' })
  })

  it('wird in Prüfung, sobald das Ticket in der Prüfspalte steht, auch während einer Anmeldung', () => {
    const reviewed = { ...ticket, stage: 'verify' as const }
    const [seen] = observedRuns([run], look({ tickets: [reviewed], deciding: ['s-01'] }))
    expect(seen).toMatchObject({ result: 'in-review', end: 2_000 })
  })

  it('eine nicht gesendete Entscheidung nennt ihren Grund, bis die Session wieder arbeitet (cli-aufrufe/53)', () => {
    const unsent = [{ id: 'release-1', sessionId: 's-01', failure: 'flag-unknown' as const }]
    const waiting = observedRuns([run], look({ deciding: ['s-01'], unsent }))
    expect(waiting[0]?.failure).toBeUndefined()
    const seen = observedRuns(waiting, look({ unsent }))
    expect(seen[0]).toMatchObject({ result: 'needs-you', failure: 'flag-unknown' })
    expect(observedRuns(seen, look({ unsent }))[0]).toMatchObject({ result: 'stuck', failure: 'flag-unknown' })
    for (const status of ['running', 'needs-you'] as const) {
      const waitingFor = status === 'needs-you' ? 'permission prompt' : undefined
      const [working] = observedRuns(seen, look({ unsent, sessions: [{ ...stopped, status, waitingFor }] }))
      expect(working).toMatchObject({ result: status })
      expect(working?.failure).toBeUndefined()
    }
  })

  // So listet Claude Code eine Session, deren Zug mit einer Frage endete: braucht dich, ohne zu sagen, wofür.
  it('eine Session, die nur auf die Antwort wartet, verdeckt weder Warten noch Grund (agent-inbox/62, cli-aufrufe/65)', () => {
    const sessions = [{ ...stopped, status: 'needs-you' as const }]
    const unsent = [{ id: 'release-1', sessionId: 's-01', failure: 'flag-unknown' as const }]
    const waiting = observedRuns([run], look({ sessions, deciding: ['s-01'] }))
    expect(waiting[0]).toMatchObject({ result: 'deciding' })
    const seen = observedRuns(waiting, look({ sessions, unsent }))
    expect(seen[0]).toMatchObject({ result: 'needs-you', failure: 'flag-unknown' })
    expect(observedRuns(seen, look({ sessions, unsent }))).toEqual(seen)
    const asking = [{ ...sessions[0]!, waitingFor: 'permission prompt' }]
    expect(observedRuns(waiting, look({ sessions: asking, deciding: ['s-01'] }))[0]).toMatchObject({
      result: 'needs-you'
    })
  })
})
