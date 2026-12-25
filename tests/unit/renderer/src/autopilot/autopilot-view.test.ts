import { describe, expect, it } from 'vitest'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import {
  autopilotSummary,
  resultTone,
  refusalWord,
  ticketLabel,
  ticketSections
} from '@src/renderer/src/autopilot/autopilot-view'
import { sid } from '@tests/fakes/session-id'
import { session, ticket } from '@tests/unit/builders'

const columns = [
  { id: 'ready', title: 'Ready' },
  { id: 'build', title: 'Build' }
]

const path = (number: string, feature = 'alpha'): string => `.scratch/${feature}/issues/${number}-t.md`

function view(fields: Partial<AutopilotView> = {}): AutopilotView {
  return {
    known: true,
    on: true,
    concurrency: 1,
    running: 0,
    trigger: { kind: 'set', column: 'ready' },
    starting: [],
    pickable: [],
    held: [],
    claimed: [],
    stuck: [],
    runs: [],
    ...fields
  }
}

describe('autopilotSummary', () => {
  it('ohne Stand gibt es keine Zusammenfassung', () => {
    expect(autopilotSummary(undefined, columns)).toBeUndefined()
  })

  it('aus: nur das Wort, ohne Plätze und Spalte', () => {
    expect(autopilotSummary(view({ on: false }), columns)).toEqual({
      tone: 'off',
      running: undefined,
      queue: undefined,
      reason: undefined
    })
  })

  it('an: belegte Plätze und was in der Auslöserspalte wartet', () => {
    const summary = autopilotSummary(
      view({ running: 1, concurrency: 2, pickable: [{ ticket: path('02') }, { ticket: path('03') }] }),
      columns
    )
    expect(summary).toEqual({
      tone: 'on',
      running: '1 von 2 läuft',
      queue: '2 in Ready',
      reason: undefined
    })
  })

  it('an ohne laufende Session: ohne „n von m läuft“, nur die Auslöserspalte (Q46)', () => {
    const summary = autopilotSummary(view(), columns)
    expect(summary?.running).toBeUndefined()
    expect(summary?.queue).toBe('Ready leer')
  })

  it('angehalten geht vor „an“ und nennt den Grund', () => {
    const summary = autopilotSummary(view({ paused: { reason: 'start-failures', at: 1 } }), columns)
    expect(summary).toMatchObject({ tone: 'paused', reason: '3 Starts gescheitert' })
  })

  it('angehalten nach Grenzstopps nennt die Läufe (laufgrenzen/05)', () => {
    const summary = autopilotSummary(view({ paused: { reason: 'limit-stops', at: 1 } }), columns)
    expect(summary).toMatchObject({ tone: 'paused', reason: '3 Läufe an Grenze gestoppt' })
  })

  it('wartet auf das Limit des Kontos statt die Spalte zu nennen, ohne Zeitpunkt bis „Fortsetzen“ (mehrere-konten/10)', () => {
    const until = new Date().setHours(23, 59, 0, 0)
    const waiting = view({ limit: { until }, running: 1, pickable: [{ ticket: path('02') }] })
    expect(autopilotSummary(waiting, columns)).toEqual({
      tone: 'on',
      running: '1 von 1 läuft',
      queue: 'wartet · Limit bis 23:59',
      reason: undefined
    })
    expect(autopilotSummary(view({ limit: {} }), columns)).toMatchObject({
      queue: 'wartet · Limit erreicht',
      held: true
    })
    expect(autopilotSummary(view({ on: false, limit: {} }), columns)?.queue).toBeUndefined()
  })

  it('nennt, was das Konto vom Nutzer braucht, statt der Spalte (mehrere-konten/04, 08)', () => {
    const summary = autopilotSummary(view({ account: 'signed-out', pickable: [{ ticket: path('02') }] }), columns)
    expect(summary).toMatchObject({ tone: 'on', queue: 'braucht dich · Abgemeldet' })
    expect(summary?.held).toBeUndefined()
    expect(autopilotSummary(view({ account: 'account-missing', limit: {} }), columns)?.queue).toBe(
      'braucht dich · Konto fehlt'
    )
  })

  it('aus geht vor „angehalten“', () => {
    expect(autopilotSummary(view({ on: false, paused: { reason: 'start-failures', at: 1 } }), columns)?.tone).toBe(
      'off'
    )
  })

  it('ohne bekannten Stand oder ohne Auslöserspalte keine Zahl für die Spalte', () => {
    expect(autopilotSummary(view({ known: false, trigger: undefined }), columns)?.queue).toBeUndefined()
    expect(autopilotSummary(view({ trigger: { kind: 'none', reason: 'no-target' } }), columns)?.queue).toBe(
      'ohne Zielspalte'
    )
  })

  it('eine Spalte ohne Titel heißt wie ihre ID', () => {
    expect(autopilotSummary(view({ trigger: { kind: 'fallback', column: 'todo' } }), columns)?.queue).toBe('todo leer')
  })
})

describe('ticketLabel', () => {
  it('nimmt Feature, Nummer, Titel und Typ aus dem Board', () => {
    const board = [ticket({ path: path('02'), number: '02', title: 'Zwei', type: 'bug' })]
    expect(ticketLabel(path('02'), board)).toEqual({
      path: path('02'),
      feature: 'alpha',
      number: '02',
      title: 'Zwei',
      bug: true
    })
  })

  it('ohne Ticket im Board aus dem Pfad und dem Titel des Laufs', () => {
    expect(ticketLabel('.scratch/beta/issues/07-sieben.md', [], 'Sieben')).toEqual({
      path: '.scratch/beta/issues/07-sieben.md',
      feature: 'beta',
      number: '07',
      title: 'Sieben',
      bug: false
    })
    expect(ticketLabel('.scratch/beta/issues/07-sieben.md', []).title).toBe('07-sieben')
  })

  it('ohne Ticketpfad: der Pfad als Titel, ohne Feature und Nummer', () => {
    expect(ticketLabel('notizen/frei.md', [])).toEqual({
      path: 'notizen/frei.md',
      feature: '',
      number: '',
      title: 'notizen/frei.md',
      bug: false
    })
  })
})

describe('refusalWord', () => {
  it('ein Wort nur, wenn kein Start versucht wurde; Fehlstarts zeigt der Stand', () => {
    expect(refusalWord({ reason: 'starting' })).toBe('starting')
    expect(refusalWord({ reason: 'no-window' })).toBe('no-window')
    expect(refusalWord({ reason: 'start-failed' })).toBeUndefined()
    expect(refusalWord({ reason: 'ticket-unreadable' })).toBeUndefined()
    expect(refusalWord({ sessionId: sid('n') })).toBeUndefined()
  })
})

describe('resultTone', () => {
  it('Farbe nur als Status: Fehler rot, braucht dich amber, läuft blau, sonst keine', () => {
    expect(resultTone('start-failed')).toBe('status-failed')
    expect(resultTone('prepare-failed')).toBe('status-failed')
    expect(resultTone('check-red')).toBe('status-failed')
    expect(resultTone('needs-you')).toBe('status-needs-you')
    expect(resultTone('running')).toBe('status-running')
    expect(resultTone('in-review')).toBeUndefined()
    expect(resultTone('stuck')).toBeUndefined()
  })
})

describe('ticketSections', () => {
  it('Hängengeblieben mit Ursache, Zeit und Ausgabe; ohne Fehlstart als „hängengeblieben“', () => {
    const sections = ticketSections(
      view({
        stuck: [
          {
            ticket: path('02'),
            worktree: '/w/alpha-02',
            failed: { ticket: path('02'), reason: 'worktree-failed', at: 50, output: 'npm ci\nExit 1' }
          },
          { ticket: path('03'), worktree: '/w/alpha-03' }
        ]
      }),
      [],
      []
    )
    expect(sections.stuck).toEqual([
      expect.objectContaining({ result: 'prepare-failed', at: 50, output: 'npm ci\nExit 1', worktree: '/w/alpha-02' }),
      expect.objectContaining({ result: 'stuck', at: undefined, output: undefined, worktree: '/w/alpha-03' })
    ])
  })

  it.each([
    ['account-missing', 'Konto fehlt'],
    ['account-duplicate', 'Konto doppelt'],
    ['signed-out', 'Abgemeldet'],
    ['rate-limited', 'Limit erreicht']
  ] as const)('hielt das Konto den Start an (%s), braucht der Lauf dich, mit dem Grund', (failure, cause) => {
    const failed = { ticket: path('02'), reason: 'start-failed' as const, failure, at: 50 }
    const { stuck } = ticketSections(view({ stuck: [{ ticket: path('02'), worktree: '/w/alpha-02', failed }] }), [], [])
    expect(stuck).toEqual([expect.objectContaining({ result: 'needs-you', cause })])
  })

  it('Tickets, deren Worktree fehlt, stehen unter Hängengeblieben, einmal je Ticket, ohne ihre Läufe unter Letzte Läufe', () => {
    const sections = ticketSections(
      view({
        stuck: [{ ticket: path('02'), worktree: '/w/alpha-02' }],
        held: [
          { ticket: path('02'), reason: 'worktree-missing' },
          { ticket: path('04'), reason: 'worktree-missing' },
          { ticket: path('05'), reason: 'blocked' }
        ],
        runs: [{ ticket: path('04'), start: 1, end: 2, result: 'stuck' }]
      }),
      [],
      []
    )
    expect(sections.missing.map(({ path: one }) => one)).toEqual([path('04')])
    expect(sections.stuck.map(({ label }) => label.path)).toEqual([path('02')])
    expect(sections.recent).toEqual([])
  })

  it('ohne Fehlstart steht die Zeit des letzten abgeschlossenen Laufs da', () => {
    const sections = ticketSections(
      view({
        stuck: [{ ticket: path('03'), worktree: '/w/alpha-03' }],
        runs: [
          { ticket: path('03'), start: 1, end: 10, result: 'in-review' },
          { ticket: path('03'), start: 20, end: 30, result: 'stuck' },
          { ticket: path('04'), start: 40, end: 50, result: 'stuck' }
        ]
      }),
      [],
      []
    )
    expect(sections.stuck[0]?.at).toBe(30)
  })

  it('In Arbeit aus den offenen Läufen und startenden Tickets, braucht dich zuerst', () => {
    const sessions = [
      session({ id: 'a', status: 'running', automatic: true }),
      session({ id: 'b', status: 'needs-you', automatic: true })
    ]
    const sections = ticketSections(
      view({
        starting: [path('04')],
        runs: [
          { ticket: path('02'), sessionId: sid('a'), worktree: '/w/a', start: 1, result: 'running' },
          { ticket: path('03'), sessionId: sid('b'), worktree: '/w/b', start: 2, result: 'running' },
          { ticket: path('09'), start: 0, end: 1, result: 'in-review' }
        ]
      }),
      [],
      sessions
    )
    expect(sections.working.map(({ label, status }) => [label.number, status])).toEqual([
      ['03', 'needs-you'],
      ['02', 'running'],
      ['04', 'starting']
    ])
    expect(sections.working[0]?.session?.id).toBe('b')
  })

  it('In Arbeit ohne Zeit, nur „gerade“ für ein frisch abgeholtes Ticket (Q45)', () => {
    const runs: AutopilotView['runs'] = [
      { ticket: path('02'), start: 1_000, result: 'running' },
      { ticket: path('03'), start: 100_000, result: 'running' }
    ]
    const sections = ticketSections(view({ starting: [path('04')], runs }), [], [], { now: 130_000 })
    expect(sections.working.map(({ label, fresh }) => [label.number, fresh])).toEqual([
      ['02', false],
      ['03', true],
      ['04', false]
    ])
    expect(sections.working[0]).not.toHaveProperty('since')
  })

  it('ein offener Lauf ohne bekannte Session nimmt sein Ergebnis', () => {
    const sections = ticketSections(
      view({ runs: [{ ticket: path('02'), sessionId: sid('x'), start: 1, result: 'needs-you' }] }),
      [],
      []
    )
    expect(sections.working).toEqual([expect.objectContaining({ status: 'needs-you', session: undefined })])
  })

  it('ein Lauf, der auf eine Entscheidung wartet, steht in Arbeit mit seinem Wort, nach braucht dich (Q94)', () => {
    const sessions = [
      session({ id: 'a', status: 'free', automatic: true }),
      session({ id: 'b', status: 'needs-you', automatic: true })
    ]
    const sections = ticketSections(
      view({
        runs: [
          { ticket: path('02'), sessionId: sid('a'), start: 1, result: 'deciding' },
          { ticket: path('03'), sessionId: sid('b'), start: 2, result: 'running' }
        ]
      }),
      [],
      sessions
    )
    expect(sections.working.map(({ label, status }) => [label.number, status])).toEqual([
      ['03', 'needs-you'],
      ['02', 'deciding']
    ])
  })

  it('ein hängengebliebenes Ticket steht nicht auch in Arbeit', () => {
    const sections = ticketSections(
      view({
        stuck: [{ ticket: path('02'), worktree: '/w' }],
        runs: [{ ticket: path('02'), start: 1, result: 'running' }]
      }),
      [],
      []
    )
    expect(sections.working).toEqual([])
  })

  it('Als Nächstes in der Reihenfolge des Wächters, Blockiert nur mit Grund `blocked`', () => {
    const board = [
      ticket({ path: path('05'), number: '05', blockedBy: ['04'] }),
      ticket({ path: path('04'), number: '04', status: 'ready-for-agent' })
    ]
    const sections = ticketSections(
      view({
        pickable: [{ ticket: path('03') }, { ticket: path('02') }],
        held: [
          { ticket: path('05'), reason: 'blocked' },
          { ticket: path('06'), reason: 'type' }
        ]
      }),
      board,
      []
    )
    expect(sections.next.map(({ number }) => number)).toEqual(['03', '02'])
    expect(sections.blocked).toEqual([expect.objectContaining({ blockers: '#04' })])
  })

  it('Blockiert nennt einen Blocker, der nur in seinem Worktree resolved ist (Q50)', () => {
    const board = [
      ticket({ path: path('05'), number: '05', blockedBy: ['04'] }),
      ticket({ path: path('04'), number: '04', status: 'resolved', worktree: '/w/alpha-04' })
    ]
    const blocked = view({ held: [{ ticket: path('05'), reason: 'blocked' }] })
    expect(ticketSections(blocked, board, []).blocked[0]?.blockers).toBe('#04')
    expect(ticketSections(blocked, board, [], { doneInMain: [path('04')] }).blocked[0]?.blockers).toBe('')
  })

  it('Hängengeblieben nach rotem Check heißt Check rot (Q41)', () => {
    const sections = ticketSections(
      view({
        stuck: [{ ticket: path('02'), worktree: '/w/alpha-02' }],
        runs: [{ ticket: path('02'), start: 1, end: 5, result: 'check-red' }]
      }),
      [],
      []
    )
    expect(sections.stuck[0]).toMatchObject({ result: 'check-red', at: 5 })
  })

  it('Letzte Läufe: nur abgeschlossene, die neuesten zuerst, ohne Tickets von oben, höchstens acht', () => {
    const done = Array.from({ length: 10 }, (_, at) => ({
      ticket: path(String(10 + at)),
      start: at,
      end: at + 1,
      result: 'in-review' as const
    }))
    const sections = ticketSections(
      view({
        stuck: [{ ticket: path('19'), worktree: '/w' }],
        runs: [...done, { ticket: path('30'), start: 20, result: 'running' }]
      }),
      [],
      []
    )
    expect(sections.recent.map(({ label }) => label.number)).toEqual(['18', '17', '16', '15', '14', '13', '12', '11'])
  })
})
