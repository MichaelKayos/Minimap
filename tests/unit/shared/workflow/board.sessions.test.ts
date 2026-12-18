import { describe, expect, it } from 'vitest'
import {
  attentionCounts,
  columnFromStage,
  columnOf,
  linkedSessions,
  liveSession,
  needsYouFirst,
  nextStart,
  restorableTickets,
  reviewColumn,
  sessionLookup,
  statusColumn,
  ticketSessionState
} from '@src/shared/workflow/board'
import { type Ticket } from '@src/shared/workflow/model'
import { defaultPrompts, sessionPhase } from '@src/shared/workflow/prompt'
import { entryPath } from '@src/shared/brands'
import { sid, sids } from '@tests/fakes/session-id'
import { config, sessionPrompt, ticket } from './board.testutil'

describe('Was dich braucht', () => {
  const sessions = [
    { id: sid('a'), status: 'needs-you' as const },
    { id: sid('b'), status: 'running' as const, replaces: sids('b-alt') },
    { id: sid('c'), status: 'free' as const },
    { id: sid('d'), status: 'ended' as const }
  ]
  const find = sessionLookup(sessions)

  it('nimmt den dringendsten Status der verknüpften Sessions, auch über frühere IDs', () => {
    expect(ticketSessionState(ticket('01', { sessions: ['d', 'c'] }), find)).toBe('free')
    expect(ticketSessionState(ticket('01', { sessions: ['b-alt', 'a'] }), find)).toBe('needs-you')
    expect(ticketSessionState(ticket('01', { sessions: ['b-alt'] }), find)).toBe('running')
    expect(ticketSessionState(ticket('01', { sessions: ['fehlt'] }), find)).toBe('none')
    expect(linkedSessions(ticket('01', { sessions: ['b', 'b-alt'] }), find).map(({ id }) => id)).toEqual(['b'])
  })

  it('zählt „braucht dich“ und „läuft“ getrennt und stellt wartende Karten nach vorn', () => {
    const list = [
      ticket('01', { sessions: ['b'] }),
      ticket('02', { sessions: ['a'] }),
      ticket('03'),
      ticket('04', { sessions: ['a'] })
    ]
    const state = (one: Ticket): ReturnType<typeof ticketSessionState> => ticketSessionState(one, find)
    expect(attentionCounts(list, state)).toEqual({ needsYou: 2, running: 1 })
    expect(needsYouFirst(list, state).map(({ number }) => number)).toEqual(['02', '04', '01', '03'])
  })

  it('bietet nach einer beendeten oder freien Session wieder den nächsten Start an', () => {
    const triaged = ticket('05', { sessions: ['c'] })
    expect(nextStart(triaged, [triaged], [], config, find)).toMatchObject({
      phase: 'build',
      canStart: true,
      preferOpen: false,
      session: { id: 'c' }
    })
    const waiting = ticket('06', { sessions: ['a'], status: 'needs-triage' })
    expect(nextStart(waiting, [waiting], [], config, find)).toMatchObject({
      phase: 'triage',
      canStart: true,
      preferOpen: true
    })
    expect(nextStart(ticket('07', { status: 'resolved' }), [], [], config, find)).toMatchObject({
      canStart: false,
      reason: 'closed'
    })
    expect(nextStart(ticket('08'), [], [], config, find, true)).toMatchObject({ canStart: false, reason: 'sunset' })
  })

  it('findet die Tickets, die Wiederbeleben zurücksetzen kann', () => {
    const list = [
      ticket('01', { status: 'wontfix', sunsetFrom: 'claimed' }),
      ticket('02', { status: 'wontfix' }),
      ticket('03', { sunsetFrom: 'x' })
    ]
    expect(restorableTickets(list, 'f').map(({ number }) => number)).toEqual(['01'])
  })
})

describe('Laufende Session vor einem neuen Start (session-templates/11)', () => {
  const sessions = [
    { id: sid('frei'), status: 'free' as const, location: 'app' as const },
    { id: sid('wartet'), status: 'needs-you' as const, location: 'terminal' as const },
    { id: sid('neu'), status: undefined, location: 'background' as const },
    { id: sid('vorbei'), status: 'ended' as const, location: 'nowhere' as const },
    { id: sid('ohne-ort'), status: 'free' as const, location: undefined },
    { id: sid('archiviert'), status: 'free' as const, location: 'app' as const, archived: true }
  ]
  const find = sessionLookup(sessions)
  const live = (...ids: string[]): string | undefined => liveSession(ticket('01', { sessions: ids }), find)?.id

  it('zählt jede verknüpfte Session mit lebendem Prozess, auch frei oder ohne Status, die dringendste zuerst', () => {
    expect(live('frei')).toBe('frei')
    expect(live('neu')).toBe('neu')
    expect(live('frei', 'wartet')).toBe('wartet')
    // Die oberste beendete verdeckt keine laufende dahinter.
    expect(live('vorbei', 'neu')).toBe('neu')
  })

  it('fragt nicht bei beendeten, archivierten, unbekannten oder ortlosen Sessions', () => {
    expect(live()).toBeUndefined()
    expect(live('vorbei', 'archiviert', 'ohne-ort', 'fehlt')).toBeUndefined()
  })
})

describe('Status vor stage (workflow-board/44)', () => {
  it('stellt needs-triage und needs-info in die Spalte ihres Status, auch wenn stage eine andere nennt', () => {
    expect(columnOf(ticket('01', { status: 'needs-info', stage: 'build' }), config)).toBe('clarify')
    expect(columnOf(ticket('01', { status: 'needs-triage', stage: 'verify' }), config)).toBe('inbox')
    expect(columnFromStage(ticket('01', { status: 'needs-info', stage: 'build' }), config)).toBe(false)
    // Fehlt die Spalte der Zuordnung, gilt die Auffangspalte.
    expect(statusColumn('needs-info', { ...config, mapping: { ...config.mapping, 'needs-info': 'weg' } })).toBe('inbox')
  })

  it('lässt andere Status weiter stage folgen', () => {
    for (const status of ['ready-for-agent', 'ready-for-human', 'claimed', 'wontfix', '']) {
      expect(columnOf(ticket('01', { status, stage: 'build' }), config)).toBe('build')
      expect(columnFromStage(ticket('01', { status, stage: 'build' }), config)).toBe(true)
    }
    expect(columnOf(ticket('01', { status: 'resolved', stage: 'build' }), config)).toBe('closed')
  })

  it('startet triagieren oder klären, auch aus einer Spalte weiter rechts', () => {
    const real = { ...config, prompt: defaultPrompts.de }
    expect(sessionPhase(ticket('01', { status: 'needs-triage', stage: 'build' }), real)).toBe('triage')
    expect(sessionPhase(ticket('01', { status: 'needs-info', stage: 'verify' }), real)).toBe('clarify')
    expect(
      nextStart(ticket('01', { status: 'needs-info', stage: 'verify' }), [], [], real, () => undefined).phase
    ).toBe('clarify')
  })
})

describe('Nachprüfen schließt (workflow-board/40)', () => {
  const feature = {
    id: 'f',
    path: entryPath('.scratch/f'),
    title: 'F',
    description: '',
    hasSpec: true,
    hasMap: false,
    hasIssues: true,
    sunset: false,
    sunsetReason: '',
    epic: '',
    sessions: [],
    specHash: ''
  }
  const real = { ...config, prompt: defaultPrompts.de }

  it('findet die Spalte „Nachprüfen“, ohne sie keine', () => {
    expect(reviewColumn(config)?.id).toBe('verify')
    const without = { ...config, columns: config.columns.filter(({ id }) => id !== 'verify'), sessionTarget: 'build' }
    // Rechts von „Bauen“ liegt dann nur noch die geschlossene Spalte.
    expect(reviewColumn(without)).toBeUndefined()
  })

  it('lässt die Bau-Session in „Nachprüfen“ enden, nicht schließen', () => {
    const de = sessionPrompt(ticket('01', { status: 'ready-for-agent' }), feature, real, 'de')
    expect(de).toContain('Setze das Ticket um.')
    expect(de).toContain('stelle das Ticket in die Spalte „Nachprüfen“: Setze im Frontmatter stage: verify.')
    expect(de).toContain('Setze den Status nicht auf resolved')
    const en = sessionPrompt(
      ticket('01', { status: 'claimed', type: 'bug' }),
      feature,
      { ...real, prompt: defaultPrompts.en },
      'en'
    )
    expect(en).toContain('First reproduce it')
    expect(en).toContain(
      'move the ticket to the column "Nachprüfen": set stage: verify in the frontmatter. Do not set the status to resolved'
    )
    // Wayfinding-Tickets schließen sich weiter selbst.
    expect(sessionPrompt(ticket('01', { type: 'research' }), feature, real, 'de')).not.toContain('stage:')
  })

  it('bleibt beim bisherigen Auftrag, wenn es keine Spalte „Nachprüfen“ gibt', () => {
    const without = { ...real, columns: real.columns.filter(({ id }) => id !== 'verify') }
    const text = sessionPrompt(ticket('01'), feature, without, 'de')
    expect(text).toContain('Setze das Ticket um. Prüfe die Abnahmekriterien und halte die Ergebnisse im Ticket fest.')
    expect(text).not.toContain('stage:')
  })

  it('schließt in der Nachprüfung nur, wenn alles stimmt, sonst zurück nach „Bauen“', () => {
    const de = sessionPrompt(ticket('01', { stage: 'verify' }), feature, real, 'de')
    expect(de).toContain('Prüfe den Commit zum Ticket und jedes Abnahmekriterium selbst')
    expect(de).toContain('Stimmt alles, schließ das Ticket mit Status resolved')
    expect(de).toContain('Zurück heißt: Setze im Frontmatter stage: build („Bauen“).')
    expect(
      sessionPrompt(ticket('01', { stage: 'verify' }), feature, { ...real, prompt: defaultPrompts.en }, 'en')
    ).toContain('Back means: set stage: build ("Bauen") in the frontmatter.')
    // Die Karte bietet in „Nachprüfen“ „Nachprüfen“ als Start an.
    expect(nextStart(ticket('01', { stage: 'verify' }), [], [], real, () => undefined).phase).toBe('review')
  })
})
