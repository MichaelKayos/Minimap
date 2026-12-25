// Rückfragen aus dem Ticket im Verlauf des Autopiloten (agent-inbox/13): welche Zeile zu fragen ist, was der Lauf
// danach zeigt, und wann er mit *Frage offen* endet. Dazu der Grund einer nicht gesendeten Antwort (cli-aufrufe/57).
import { describe, expect, it } from 'vitest'
import { questionTexts } from '@src/shared/autopilot/check-red'
import { questionsToAsk } from '@src/shared/autopilot/question-asks'
import { observedRuns, runsView, type AutopilotRun, type RunObservation } from '@src/shared/autopilot/runs'
import type { AskedQuestion } from '@src/shared/autopilot/run-waits'
import { defaultConfig } from '@src/shared/workflow/config'
import { sid } from '@tests/fakes/session-id'
import { session, ticket as buildTicket } from '../../builders'

const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const path = '.scratch/f/issues/01-t.md'
const ticketWith = (comments: string, fields = {}) =>
  buildTicket({ path, feature: 'f', number: '01', title: 'T01', stage: 'build', comments, ...fields })
const free = session({ id: 's-01', status: 'free', location: 'background', worktree: '/wt/f-01' })
const working = { ...free, status: 'running' as const }
const run: AutopilotRun = {
  ticket: path,
  title: 'T01',
  sessionId: sid('s-01'),
  worktree: '/wt/f-01',
  start: 100,
  result: 'running'
}
const comments = '**Frage:** Welches Format?\nCSV oder JSON?\n\nMehr dazu im Code.'
const asked: AskedQuestion = {
  sessionId: 's-01',
  startedAt: 100,
  line: 1,
  threadId: 'chat-1',
  messageId: 'frage-1',
  state: 'open'
}

function look(fields: Partial<RunObservation> = {}): RunObservation {
  return {
    workflow,
    tickets: [ticketWith(comments)],
    sessions: [free],
    pending: [],
    stuck: [path],
    seenSince: 1_000,
    now: 2_000,
    ...fields
  }
}
const [first] = [observedRuns([run], look({ deciding: ['s-01'], asked: [asked] }))]

describe('Text einer Rückfrage', () => {
  it('reicht vom Anfang der Zeile bis zur nächsten Leerzeile', () => {
    expect(questionTexts(comments)).toEqual(['Welches Format?\nCSV oder JSON?'])
    expect(questionTexts('**Frage:** Eins?\n**Frage:** Zwei?\r\n\r\nx\n  **Frage:**\nDrei?')).toEqual([
      'Eins?',
      'Zwei?',
      'Drei?'
    ])
    expect(questionTexts('Keine Frage')).toEqual([])
  })
})

describe('Welche Zeile der Autopilot fragt', () => {
  const ask = (runs: AutopilotRun[], fields: Partial<Parameters<typeof questionsToAsk>[1]> = {}) =>
    questionsToAsk(runs, { ...look(), sessions: [free], ...fields }).map(({ line, text }) => [line, text])

  it('die neue Zeile eines offenen Laufs, mit Angaben aus dem Lauf', () => {
    expect(questionsToAsk([run], { ...look(), sessions: [free] })).toEqual([
      {
        ticket: path,
        title: 'T01',
        startedAt: 100,
        sessionId: 's-01',
        worktree: '/wt/f-01',
        line: 1,
        text: 'Welches Format?\nCSV oder JSON?'
      }
    ])
  })

  it('keine schon gestellte, keine von vor dem Lauf, nur die weitere', () => {
    expect(ask([run], { asked: [asked] })).toEqual([])
    expect(ask([{ ...run, questionSeen: 1 }])).toEqual([])
    const more = [ticketWith(comments + '\n\n**Frage:** Und das Trennzeichen?')]
    expect(ask([run], { tickets: more, asked: [asked] })).toEqual([[2, 'Und das Trennzeichen?']])
  })

  it('nichts vor dem ersten Blick, nach dem Ende, in der Prüfspalte, ohne lebende Session oder ohne Text', () => {
    expect(ask([{ ...run, title: undefined }])).toEqual([])
    expect(ask([{ ...run, start: 1_000 }])).toEqual([])
    expect(ask([{ ...run, end: 5, result: 'stuck' }])).toEqual([])
    expect(ask([run], { tickets: [ticketWith(comments, { stage: 'verify' })] })).toEqual([])
    expect(ask([run], { sessions: [] })).toEqual([])
    expect(ask([run], { sessions: [{ ...free, status: 'ended' }] })).toEqual([])
    expect(ask([run], { sessions: [{ ...free, kind: 'native' }] })).toEqual([])
    expect(ask([run], { tickets: [ticketWith('**Frage:**\n\nText')] })).toEqual([])
  })
})

describe('Lauf mit Rückfrage', () => {
  it('wartet statt mit „Frage offen“ zu enden und nennt die Unterhaltung', () => {
    expect(first).toEqual([
      {
        ...run,
        result: 'deciding',
        questionSeen: 1,
        question: { threadId: 'chat-1', messageId: 'frage-1' }
      }
    ])
    const [view] = runsView(first!)
    expect(view).toHaveProperty('question')
    expect(view).not.toHaveProperty('questionSeen')
  })

  it('läuft nach der Antwort weiter; dieselbe Zeile fragt nicht wieder, auch wenn der Speicher sie vergaß', () => {
    const resumed = observedRuns(first!, look({ sessions: [working], asked: [{ ...asked, state: 'finished' }] }))
    expect(resumed[0]).toMatchObject({ result: 'running', questionSeen: 1 })
    expect(resumed[0]?.question).toBeUndefined()
    expect(questionsToAsk(resumed, { ...look(), sessions: [free] })).toEqual([])
  })

  it('nicht gestellt endet der Lauf wie bisher mit „Frage offen“', () => {
    expect(observedRuns([run], look())[0]).toMatchObject({ result: 'question-open', end: 2_000 })
  })

  it('geschlossen ohne Antwort: Der Lauf braucht dich, auch bei der nächsten Lesung, bis die Session arbeitet', () => {
    const dismissed = look({ asked: [{ ...asked, state: 'dismissed' }] })
    const closed = observedRuns(first!, dismissed)
    expect(closed[0]).toMatchObject({ result: 'needs-you' })
    expect(closed[0]?.end).toBeUndefined()
    expect(observedRuns(closed, dismissed)).toEqual(closed)
    const back = observedRuns(closed, { ...dismissed, sessions: [working] })
    expect(back[0]).toMatchObject({ result: 'running' })
    expect(observedRuns(back, dismissed)[0]).toMatchObject({ result: 'stuck' })
  })

  it('geschlossen, während der Zug noch läuft: Er braucht dich, sobald er endet', () => {
    const dismissed = look({ asked: [{ ...asked, state: 'dismissed' }] })
    const busy = observedRuns([{ ...run, questionSeen: 1 }], { ...dismissed, sessions: [working] })
    expect(observedRuns(busy, dismissed)[0]).toMatchObject({ result: 'needs-you' })
  })
})

describe('Nicht gesendet zwischen zwei Blicken (cli-aufrufe/57)', () => {
  const quiet = [ticketWith('')]
  const unsent = [{ id: 'release-1', sessionId: 's-01', failure: 'too-large' as const }]

  it('nennt den Grund, ohne den Lauf je wartend gesehen zu haben', () => {
    const seen = observedRuns([run], look({ tickets: quiet, unsent }))
    expect(seen[0]).toMatchObject({ result: 'needs-you', failure: 'too-large' })
    expect(observedRuns(seen, look({ tickets: quiet, unsent }))[0]).toMatchObject({
      result: 'stuck',
      failure: 'too-large'
    })
  })

  it('ein alter Grund kommt nicht zurück, wenn die Session danach gearbeitet hat', () => {
    const back = observedRuns([run], look({ tickets: quiet, unsent, sessions: [working] }))
    const [later] = observedRuns(back, look({ tickets: quiet, unsent }))
    expect(later).toMatchObject({ result: 'stuck' })
    expect(later?.failure).toBeUndefined()
  })
})

describe('Das Board kennt das Ticket nicht mehr, und die Session ist beendet (laufgrenzen/05)', () => {
  const gone = { tickets: [], sessions: [{ ...free, status: 'ended' as const }] }
  const held = [{ sessionId: 's-01', until: 60_000 }]

  it.each([
    ['eine offene Rückfrage', { deciding: ['s-01'] }],
    ['eine eben fortgesetzte Session', { resumed: held }],
    ['eine noch nicht gestellte Rückfrage', { asking: held }]
  ])('%s hält den Lauf offen', (_name, waits) => {
    expect(observedRuns([run], look({ ...gone, ...waits }))).toEqual([run])
  })

  it('sonst endet er als hängengeblieben', () => {
    expect(observedRuns([run], look(gone))).toEqual([{ ...run, result: 'stuck', end: 2_000 }])
  })
})
