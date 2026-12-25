import { describe, expect, it } from 'vitest'
import {
  MAX_RUNS,
  observedRuns,
  readAutopilotRuns,
  runsView,
  startedRun,
  type AutopilotRun,
  type RunObservation
} from '@src/shared/autopilot/runs'
import type { Session } from '@src/shared/session'
import { defaultConfig } from '@src/shared/workflow/config'
import { sid } from '@tests/fakes/session-id'
import { session, ticket as buildTicket } from '../../builders'

const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)

const path = (number: string): string => `.scratch/f/issues/${number}-t.md`
const ticket = (number: string, fields: Parameters<typeof buildTicket>[0] = {}) =>
  buildTicket({ path: path(number), feature: 'f', number, title: `T${number}`, stage: 'build', ...fields })

const running = (number: string, fields: Partial<AutopilotRun> = {}): AutopilotRun => ({
  ticket: path(number),
  sessionId: sid(`s-${number}`),
  worktree: `/wt/f-${number}`,
  start: 100,
  result: 'running',
  ...fields
})

function look(fields: Partial<RunObservation> = {}): RunObservation {
  return {
    workflow,
    tickets: [ticket('01')],
    sessions: [],
    pending: [],
    stuck: [],
    seenSince: 1_000,
    now: 2_000,
    ...fields
  }
}

const now = (at: number) => ({ now: at, manual: false })
const live = (number: string, status: Session['status']) => session({ id: `s-${number}`, status })

describe('Verlauf der Läufe: Schreiben beim Start', () => {
  it('trägt einen gelungenen Start als läuft ein, ohne Ende', () => {
    const runs = startedRun(
      [],
      path('01'),
      { sessionId: sid('s-01'), worktree: '/wt/f-01' },
      { now: 100, manual: false }
    )
    expect(runs).toEqual([
      {
        ticket: path('01'),
        sessionId: 's-01',
        worktree: '/wt/f-01',
        start: 100,
        result: 'running',
        clock: { worked: 0, at: 100, working: true }
      }
    ])
  })

  it('trägt Vorbereitung und Start gescheitert mit Ende gleich Start und der Ausgabe ein', () => {
    const prepared = startedRun(
      [],
      path('01'),
      { reason: 'prepare-failed', worktree: '/wt/f-01', output: 'npm ci rot' },
      { now: 100, manual: false }
    )
    const started = startedRun(
      prepared,
      path('02'),
      { reason: 'start-failed', output: 'kein claude', failure: 'workspace-trust', launched: true },
      { now: 200, manual: true }
    )
    expect(started).toEqual([
      {
        ticket: path('01'),
        worktree: '/wt/f-01',
        start: 100,
        end: 100,
        result: 'prepare-failed',
        reason: 'prepare-failed',
        output: 'npm ci rot'
      },
      {
        ticket: path('02'),
        start: 200,
        end: 200,
        result: 'start-failed',
        reason: 'start-failed',
        output: 'kein claude',
        failure: 'workspace-trust',
        launched: true,
        manual: true
      }
    ])
  })

  it('ordnet die übrigen Gründe zu: Worktree als Vorbereitung, sonst Start gescheitert', () => {
    const at = { now: 100, manual: false }
    expect(startedRun([], path('01'), { reason: 'worktree-failed' }, at)[0]).toMatchObject({
      result: 'prepare-failed',
      reason: 'worktree-failed'
    })
    expect(startedRun([], path('01'), { reason: 'worktree-unavailable' }, at)[0]?.result).toBe('prepare-failed')
    expect(startedRun([], path('01'), { reason: 'ticket-copy-failed' }, at)[0]?.result).toBe('prepare-failed')
    for (const reason of ['ticket-unreadable', 'wrong-type', 'no-template'] as const)
      expect(startedRun([], path('01'), { reason }, at)[0]).toMatchObject({ result: 'start-failed', reason })
  })

  it('trägt ohne Fenster nichts ein: Das ist kein Lauf', () => {
    const before = [running('01', { result: 'stuck', end: 150 })]
    expect(startedRun(before, path('02'), { reason: 'no-window' }, { now: 200, manual: false })).toBe(before)
  })

  it('legt bei „Erneut starten“ einen neuen Eintrag an und beendet einen offenen desselben Tickets als hängengeblieben', () => {
    const before = [running('01'), running('02')]
    const runs = startedRun(
      before,
      path('01'),
      { sessionId: sid('s-01b'), worktree: '/wt/f-01' },
      { now: 300, manual: true }
    )
    expect(runs).toEqual([
      { ...running('01'), result: 'stuck', end: 300 },
      running('02'),
      {
        ticket: path('01'),
        sessionId: 's-01b',
        worktree: '/wt/f-01',
        start: 300,
        result: 'running',
        clock: { worked: 0, at: 300, working: true },
        manual: true
      }
    ])
  })

  it('behält nur die letzten Einträge', () => {
    const many = Array.from({ length: MAX_RUNS }, (_, at) => running('01', { start: at, result: 'stuck', end: at }))
    const runs = startedRun(many, path('02'), { reason: 'start-failed' }, { now: 999, manual: false })
    expect(runs).toHaveLength(MAX_RUNS)
    expect(runs[0]?.start).toBe(1)
    expect(runs.at(-1)?.ticket).toBe(path('02'))
  })

  it('verdrängt nie einen offenen Lauf, auch nicht durch zurückhaltende Grenzstopps', () => {
    const stops = Array.from({ length: MAX_RUNS }, (_, at) =>
      running(String(at + 10), { start: at, result: 'limit-stopped', end: at })
    )
    const runs = startedRun([running('01', { start: 0 }), ...stops], path('02'), { reason: 'start-failed' }, now(999))
    expect(runs).toHaveLength(MAX_RUNS)
    expect(runs[0]).toEqual(running('01', { start: 0 }))
    expect(runs.at(-1)?.ticket).toBe(path('02'))
  })
})

describe('Verlauf der Läufe: Lesen', () => {
  it('liest gültige Einträge und lässt ungültige weg', () => {
    const stored = [
      running('01'),
      { ...running('02'), result: 'fertig' },
      { ticket: path('03') },
      'kaputt',
      { ...running('04', { result: 'in-review', end: 500, title: 'T04' }), unbekannt: 1 }
    ]
    expect(readAutopilotRuns(stored)).toEqual([
      running('01'),
      running('04', { result: 'in-review', end: 500, title: 'T04' })
    ])
  })

  it('liest eine ungültige Datei als leeren Verlauf', () => {
    expect(readAutopilotRuns(undefined)).toEqual([])
    expect(readAutopilotRuns({ runs: [] })).toEqual([])
    expect(readAutopilotRuns('kaputt')).toEqual([])
  })

  it('begrenzt beim Lesen auf die letzten Einträge', () => {
    const many = Array.from({ length: MAX_RUNS + 5 }, (_, at) => running('01', { start: at }))
    const runs = readAutopilotRuns(many)
    expect(runs).toHaveLength(MAX_RUNS)
    expect(runs[0]?.start).toBe(5)
  })

  it('gibt der Oberfläche den Verlauf ohne die Ausgabe und ohne die Befehle oder Dateien der Ursache', () => {
    expect(
      runsView([running('01', { result: 'start-failed', end: 100, output: 'lang', affected: ['npm ci'] })])
    ).toEqual([running('01', { result: 'start-failed', end: 100 })])
  })
})

describe('Verlauf der Läufe: Ergebnis aus dem Beobachteten', () => {
  it('steht auf in Prüfung mit Ende, sobald das Ticket in der Prüfspalte steht', () => {
    const runs = observedRuns([running('01')], look({ tickets: [ticket('01', { stage: 'verify' })] }))
    expect(runs).toEqual([running('01', { result: 'in-review', end: 2_000, title: 'T01' })])
  })

  it('steht auf in Prüfung, wenn die Session das Ticket ohne Prüfspalte schließt', () => {
    const runs = observedRuns([running('01')], look({ tickets: [ticket('01', { status: 'resolved', stage: '' })] }))
    expect(runs[0]).toMatchObject({ result: 'in-review', end: 2_000 })
  })

  it('folgt dem Status der Session: braucht dich und zurück zu läuft, ohne Ende', () => {
    const needs = observedRuns([running('01')], look({ sessions: [live('01', 'needs-you')] }))
    expect(needs).toEqual([running('01', { result: 'needs-you', title: 'T01' })])
    const back = observedRuns(needs, look({ sessions: [live('01', 'running')] }))
    expect(back).toEqual([running('01', { result: 'running', title: 'T01' })])
  })

  it('findet die Session auch unter einer neuen ID', () => {
    const replaced = session({ id: 's-neu', status: 'needs-you', replaces: ['s-01'] })
    expect(observedRuns([running('01')], look({ sessions: [replaced] }))[0]?.result).toBe('needs-you')
  })

  it('steht auf hängengeblieben mit Ende, wenn die Session beendet oder fort ist und das Ticket nicht in der Prüfspalte', () => {
    for (const sessions of [[live('01', 'ended')], []])
      expect(observedRuns([running('01')], look({ sessions }))[0]).toMatchObject({ result: 'stuck', end: 2_000 })
  })

  it('steht bei freier Session nur dann auf hängengeblieben, wenn die Warteschlange das Ticket so sieht (Q13)', () => {
    const free = [live('01', 'free')]
    const stuck = observedRuns([running('01')], look({ sessions: free, stuck: [path('01')] }))
    expect(stuck[0]).toMatchObject({ result: 'stuck', end: 2_000 })
    const before = [running('01', { title: 'T01' })]
    expect(observedRuns(before, look({ sessions: free }))).toBe(before)
  })

  it('setzt einen hängengebliebenen Lauf auf in Prüfung, wenn seine Session das Ticket später in die Prüfspalte bringt', () => {
    const before = [running('01', { title: 'T01', result: 'stuck', end: 150 })]
    const verify = { tickets: [ticket('01', { stage: 'verify' })] }
    expect(observedRuns(before, look({ ...verify, sessions: [live('01', 'free')] }))).toEqual([
      running('01', { title: 'T01', result: 'in-review', end: 2_000 })
    ])
    // Ohne die Session (fort oder beendet) oder mit einem neueren Lauf des Tickets bleibt er, wie er ist.
    expect(observedRuns(before, look(verify))).toBe(before)
    expect(observedRuns(before, look({ ...verify, sessions: [live('01', 'ended')] }))).toBe(before)
    const newer = [...before, running('01', { title: 'T01', start: 500, result: 'start-failed', end: 500 })]
    expect(observedRuns(newer, look({ ...verify, sessions: [live('01', 'free')] }))).toBe(newer)
  })

  it('endet als Check rot mit Ende, sobald unter Comments eine neue Zeile **Check rot:** steht (Q41)', () => {
    const red = { tickets: [ticket('01', { comments: '**Check rot:** npm run check\nTypecheck rot' })] }
    for (const status of ['running', 'free'] as const)
      expect(observedRuns([running('01', { title: 'T01' })], look({ ...red, sessions: [live('01', status)] }))).toEqual(
        [running('01', { title: 'T01', result: 'check-red', end: 2_000 })]
      )
    // In der Prüfspalte gilt in Prüfung, auch mit der Zeile.
    const verify = { tickets: [ticket('01', { stage: 'verify', comments: '**Check rot:** alt' })] }
    expect(observedRuns([running('01', { title: 'T01' })], look(verify))[0]?.result).toBe('in-review')
  })

  it('beendet nur bei einer neuen Frage unter Comments den Lauf als Frage offen', () => {
    const sessions = [live('01', 'running')]
    const observe = (comments: string) => look({ tickets: [ticket('01', { comments })], sessions })
    const old = '**Frage:** erste Frage'
    const seen = observedRuns([running('01')], observe(old))
    expect(observedRuns(seen, observe(old))).toBe(seen)
    const result = observedRuns(seen, observe(old + '\n  **Frage:** noch eine Frage'))
    expect(result[0]).toMatchObject({ result: 'question-open', end: 2000 })
  })

  it('zählt eine Zeile **Check rot:** aus einem früheren Lauf nicht mit, etwa nach „Erneut starten“ (Q41)', () => {
    const old = '**Check rot:** erster Lauf'
    const sessions = [live('01', 'running')]
    const seen = observedRuns([running('01')], look({ tickets: [ticket('01', { comments: old })], sessions }))
    expect(seen).toEqual([running('01', { title: 'T01', checkRedSeen: 1 })])
    expect(observedRuns(seen, look({ tickets: [ticket('01', { comments: old })], sessions }))).toBe(seen)
    const again = { tickets: [ticket('01', { comments: `${old}\n\n**Check rot:** zweiter Lauf` })], sessions }
    expect(observedRuns(seen, look(again))[0]).toMatchObject({ result: 'check-red', end: 2_000 })
  })

  it('setzt einen Lauf mit Check rot auf in Prüfung, wenn seine Session das Ticket später in die Prüfspalte bringt', () => {
    const before = [running('01', { title: 'T01', result: 'check-red', end: 150 })]
    const verify = { tickets: [ticket('01', { stage: 'verify' })], sessions: [live('01', 'free')] }
    expect(observedRuns(before, look(verify))[0]).toMatchObject({ result: 'in-review', end: 2_000 })
  })

  it('lässt einen Lauf ohne bekannten Status der Session offen', () => {
    const unknown = session({ id: 's-01' })
    const before = [running('01', { title: 'T01' })]
    expect(observedRuns(before, look({ sessions: [unknown] }))).toBe(before)
  })

  it('wartet bei einem gerade gestarteten Lauf: nach dem Lesen gestartet, noch startend oder nicht lesbar', () => {
    const before = [running('01', { title: 'T01' })]
    expect(observedRuns([running('01', { start: 1_500, title: 'T01' })], look())).toEqual([
      running('01', { start: 1_500, title: 'T01' })
    ])
    expect(observedRuns(before, look({ pending: [path('01')] }))).toBe(before)
  })

  describe('Ticket nicht mehr im Board', () => {
    it.each([
      ['fort', []],
      ['beendet', [live('09', 'ended')]]
    ])('endet als hängengeblieben, wenn die Session %s ist', (_case, sessions) => {
      expect(observedRuns([running('09')], look({ sessions }))).toEqual([
        running('09', { result: 'stuck', end: 2_000 })
      ])
    })

    it.each(['running', 'needs-you', 'free', undefined] as const)('bleibt offen bei Status %s', (status) => {
      const before = [running('09')]
      expect(observedRuns(before, look({ sessions: [live('09', status)] }))).toBe(before)
    })

    it('bleibt offen, solange die Lesung es noch nicht wissen kann oder eine Entscheidung wartet', () => {
      const before = [running('09')]
      expect(observedRuns(before, look({ pending: [path('09')] }))).toBe(before)
      expect(observedRuns(before, look({ deciding: ['s-09'] }))).toBe(before)
      const later = [running('09', { start: 1_500 })]
      expect(observedRuns(later, look())).toBe(later)
    })
  })

  it('ändert abgeschlossene Läufe sonst nicht mehr', () => {
    const before = [running('01', { result: 'stuck', end: 150 }), running('01', { result: 'start-failed', end: 100 })]
    expect(observedRuns(before, look({ tickets: [ticket('01', { stage: 'verify' })] }))).toBe(before)
  })

  it('ergänzt den Titel aus dem Board, auch wenn sich sonst nichts ändert', () => {
    const runs = observedRuns([running('01')], look({ sessions: [live('01', 'running')] }))
    expect(runs).toEqual([running('01', { title: 'T01' })])
  })

  it('gibt ohne Änderung dieselbe Liste zurück', () => {
    const before = [running('01', { title: 'T01' })]
    expect(observedRuns(before, look({ sessions: [live('01', 'running')] }))).toBe(before)
  })
})
