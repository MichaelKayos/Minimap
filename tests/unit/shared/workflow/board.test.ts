import { describe, expect, it } from 'vitest'
import {
  canMove,
  canStartSession,
  closeRefusal,
  columnOf,
  countTickets,
  isOpenWork,
  nextStart,
  matchesFeature,
  nextNumber,
  openBlockers,
  blockerLabel
} from '@src/shared/workflow/board'
import {
  changeResolvedColumn,
  moveColumn,
  newColumnId,
  normalizeConfig,
  removeColumn
} from '@src/shared/workflow/config'
import { feature as buildFeature } from '@tests/unit/builders'
import { config, ticket } from './board.testutil'

describe('Spalte eines Tickets', () => {
  it('folgt resolved, dann stage, dann der Zuordnung, sonst dem Auffang', () => {
    expect(columnOf(ticket('01', { status: 'resolved', stage: 'build' }), config)).toBe('closed')
    expect(columnOf(ticket('01', { stage: 'build' }), config)).toBe('build')
    expect(columnOf(ticket('01', { stage: 'closed' }), config)).toBe('ready')
    expect(columnOf(ticket('01', { stage: 'gibt-es-nicht' }), config)).toBe('ready')
    expect(columnOf(ticket('01', { status: '' }), config)).toBe('inbox')
    expect(columnOf(ticket('01', { status: 'erfunden' }), { ...config, fallback: 'clarify' })).toBe('clarify')
  })
})

describe('Blockaden und Zähler', () => {
  const tickets = [
    ticket('01', { status: 'resolved' }),
    ticket('02', { blockedBy: ['01'] }),
    ticket('03', { blockedBy: ['01', '02'] }),
    ticket('04', { blockedBy: ['09'] }),
    ticket('01', { feature: 'anderes', path: 'x/anderes/issues/01-a.md' })
  ]
  it('zeigt offene und fehlende Abhängigkeiten im selben Feature', () => {
    expect(openBlockers(tickets[1]!, tickets, [])).toEqual([])
    expect(openBlockers(tickets[2]!, tickets, []).map(({ number }) => number)).toEqual(['02'])
    expect(openBlockers(tickets[3]!, tickets, [])).toEqual([
      { id: '09', feature: 'f', number: '09', elsewhere: false, ticket: undefined }
    ])
  })
  it('löst Abhängigkeiten in anderen Features auf', () => {
    const fremd = ticket('28', { feature: 'sessions', path: '.scratch/sessions/issues/28-s.md' })
    const fertig = ticket('03', { feature: 'sessions', path: '.scratch/sessions/issues/03-s.md', status: 'resolved' })
    const all = [fremd, fertig, ticket('28')]
    const waiting = ticket('12', { blockedBy: ['sessions/28', 'sessions/03', 'fehlt/01', 'f/28'] })
    const blockers = openBlockers(waiting, all, [])
    expect(blockers.map(({ id, ticket: found }) => [id, found?.path])).toEqual([
      ['sessions/28', '.scratch/sessions/issues/28-s.md'],
      ['fehlt/01', undefined],
      ['f/28', '.scratch/f/issues/28-t.md']
    ])
    expect(blockers.map(blockerLabel)).toEqual(['sessions #28', 'fehlt #01', '#28'])
    expect(canStartSession(waiting, all, [])).toBe(false)
    expect(countTickets([waiting], all, []).blocked).toBe(1)
    expect(openBlockers(ticket('12', { blockedBy: ['sessions/03'] }), all, [])).toEqual([])
    expect(
      closeRefusal(ticket('12', { criteria: [{ checked: true, label: 'a' }], blockedBy: ['sessions/28'] }), all, [])
    ).toBe('blocked')
  })
  it('zählt blockierte zu den offenen', () => {
    expect(countTickets(tickets.slice(0, 4), tickets, [])).toEqual({ open: 3, blocked: 2, closed: 1, archived: 0 })
  })
  it('schließt nur mit allen Kriterien und ohne Blockade', () => {
    const done = [{ checked: true, label: 'a' }]
    expect(closeRefusal(ticket('05'), tickets, [])).toBe('criteria')
    expect(closeRefusal(ticket('05', { criteria: [...done, { checked: false, label: 'b' }] }), tickets, [])).toBe(
      'criteria'
    )
    expect(closeRefusal(ticket('05', { criteria: done, blockedBy: ['02'] }), tickets, [])).toBe('blocked')
    expect(closeRefusal(ticket('05', { criteria: done }), tickets, [])).toBeUndefined()
    expect(closeRefusal(tickets[0]!, tickets, [])).toBe('closed')
  })
  it('bewegt und startet nur offene Tickets', () => {
    expect(canMove(ticket('05'), 'build', config)).toBe(true)
    expect(canMove(ticket('05'), 'closed', config)).toBe(false)
    expect(canMove(tickets[0]!, 'build', config)).toBe(false)
    expect(canStartSession(tickets[2]!, tickets, [])).toBe(false)
    expect(canStartSession(ticket('05', { status: 'wontfix' }), tickets, [])).toBe(false)
  })
  it('vergibt die nächste Nummer', () => {
    expect(nextNumber([])).toBe('01')
    expect(nextNumber(['01', '09', '03'])).toBe('10')
    expect(nextNumber(['099'])).toBe('100')
  })
})

describe('Feature-Suche', () => {
  const feature = buildFeature({
    id: 'ai-workflow',
    path: '.scratch/workflow-board',
    title: 'Workflow-Board',
    description: 'Tickets neben dem Raster.'
  })

  it('findet Name, Ordner und Beschreibung ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(matchesFeature(feature, '')).toBe(true)
    expect(matchesFeature(feature, '  board ')).toBe(true)
    expect(matchesFeature(feature, 'AI-WORK')).toBe(true)
    expect(matchesFeature(feature, '.scratch/')).toBe(true)
    expect(matchesFeature(feature, 'raster')).toBe(true)
    expect(matchesFeature(feature, 'canvas')).toBe(false)
  })
})

describe('Einstellungen', () => {
  it('nimmt Gültiges und hält Zuordnungen auf vorhandenen Spalten', () => {
    const changed = normalizeConfig(
      {
        root: './docs/features/',
        columns: [
          { id: 'a', title: ' A ' },
          { id: 'a', title: 'doppelt' },
          { id: 'B!', title: 'ungültig' },
          { id: 'done', title: '', color: 'green' }
        ],
        mapping: { resolved: 'done', 'needs-info': 'fehlt' },
        fallback: 'done',
        sessionTarget: 'done',
        prompt: ''
      },
      config
    )
    expect(changed.root).toBe('docs/features')
    // Grün gehört dem Status einer Session: Die Spalte bekommt einen Stufen-Ton.
    expect(changed.columns).toEqual([
      { id: 'a', title: 'A', color: 'slate' },
      { id: 'done', title: 'done', color: 'moss' }
    ])
    expect(changed.fallback).toBe('a')
    expect(changed.mapping['needs-info']).toBe('a')
    expect(changed.mapping.resolved).toBe('done')
    expect(changed.sessionTarget).toBe('')
    expect(changed.prompt).toBe(config.prompt)
  })
  it('fällt bei Unsinn auf die Vorgabe zurück', () => {
    expect(normalizeConfig('kaputt', config)).toEqual(config)
    expect(normalizeConfig({ root: '../draußen' }, config).root).toBe('.scratch')
    // Gespeichert vor der Vorlage für Features: Sie kommt aus der Vorgabe.
    expect(normalizeConfig({ ...config, featurePrompt: undefined }, config).featurePrompt).toBe(config.featurePrompt)
    expect(normalizeConfig({ ...config, featurePrompt: 'Eigene' }, config).featurePrompt).toBe('Eigene')
    expect(normalizeConfig({ ...config, boardPrompt: undefined }, config).boardPrompt).toBe(config.boardPrompt)
    expect(normalizeConfig({ ...config, boardPrompt: '  ' }, config).boardPrompt).toBe(config.boardPrompt)
    expect(normalizeConfig({ ...config, boardPrompt: 'Eigene' }, config).boardPrompt).toBe('Eigene')
    // Sessions bei „Neues Ticket“ und „Neues Feature“: an, bis jemand sie abschaltet.
    expect(normalizeConfig({ ...config, ticketSession: undefined, featureSession: undefined }, config)).toMatchObject({
      ticketSession: true,
      featureSession: true
    })
    expect(normalizeConfig({ ...config, ticketSession: false }, config).ticketSession).toBe(false)
  })
  it('entfernt Spalten, ohne Zuordnungen ins Leere zeigen zu lassen', () => {
    const changed = removeColumn(config, 'inbox')
    expect(changed.columns.map(({ id }) => id)).not.toContain('inbox')
    expect(changed.fallback).toBe('clarify')
    expect(changed.mapping['needs-triage']).toBe('clarify')
    expect(removeColumn(config, 'closed')).toBe(config)
    expect(removeColumn(removeColumn(config, 'build'), 'build').sessionTarget).toBe('')
  })
  it('ordnet um und wechselt die geschlossene Spalte mit stabilen IDs', () => {
    expect(
      moveColumn(config, 'inbox', 1)
        .columns.map(({ id }) => id)
        .slice(0, 2)
    ).toEqual(['clarify', 'inbox'])
    expect(moveColumn(config, 'inbox', -1)).toBe(config)
    const changed = changeResolvedColumn(config, 'verify')
    expect(changed.mapping.resolved).toBe('verify')
    expect(changed.mapping['ready-for-human']).toBe('closed')
    expect(newColumnId(config, ['stage-1'])).toBe('stage-2')
  })
})

describe('Archiv', () => {
  it('zählt Archivierte für sich, sperrt sie und lässt nur archivierte erledigte Abhängigkeiten gelten', () => {
    const done = ticket('01', { status: 'archived', archivedFrom: 'resolved — fertig' })
    const dropped = ticket('02', { status: 'archived', archivedFrom: 'needs-triage' })
    const waiting = ticket('03', { blockedBy: ['01'] })
    const stuck = ticket('04', { blockedBy: ['02'] })
    const all = [done, dropped, waiting, stuck]
    expect(countTickets(all, all, [])).toEqual({ open: 2, blocked: 1, closed: 0, archived: 2 })
    expect(openBlockers(waiting, all, [])).toEqual([])
    expect(openBlockers(stuck, all, []).map(({ number }) => number)).toEqual(['02'])
    expect(canMove(dropped, 'build', config)).toBe(false)
    expect(canStartSession(dropped, all, [])).toBe(false)
    expect(closeRefusal(dropped, all, [])).toBe('closed')
    expect(all.filter(isOpenWork).map(({ number }) => number)).toEqual(['03', '04'])
  })
})

describe('Eine Blocker-Regel: erledigt ist nur, was es im Hauptordner ist (Q58)', () => {
  const criteria = [{ checked: true, label: 'a' }]
  // `02` ist nur in seinem ungemergten Worktree resolved, `03` im Hauptordner, im Worktree noch offen.
  const onlyInWorktree = ticket('02', { status: 'resolved', worktree: '/wt/f-02' })
  const doneInMainOnly = ticket('03', { stage: 'build', worktree: '/wt/f-03' })
  const waiting = ticket('05', { blockedBy: ['02'], criteria })
  const free = ticket('06', { blockedBy: ['03'], criteria })
  const all = [onlyInWorktree, doneInMainOnly, waiting, free]
  const doneInMain = [doneInMainOnly.path]
  const none = (): undefined => undefined

  it('zählt einen Blocker, der nur in seinem Worktree resolved ist, als offen', () => {
    expect(openBlockers(waiting, all, doneInMain).map(({ number }) => number)).toEqual(['02'])
    expect(countTickets([waiting], all, doneInMain).blocked).toBe(1)
    expect(canStartSession(waiting, all, doneInMain)).toBe(false)
    expect(nextStart(waiting, all, doneInMain, config, none)).toMatchObject({ canStart: false, reason: 'blocked' })
    expect(closeRefusal(waiting, all, doneInMain)).toBe('blocked')
  })

  it('zählt einen Blocker, der im Hauptordner resolved ist, als erledigt, auch wenn sein Worktree offen ist', () => {
    expect(openBlockers(free, all, doneInMain)).toEqual([])
    expect(countTickets([free], all, doneInMain).blocked).toBe(0)
    expect(canStartSession(free, all, doneInMain)).toBe(true)
    expect(nextStart(free, all, doneInMain, config, none)).toMatchObject({ canStart: true })
    expect(closeRefusal(free, all, doneInMain)).toBeUndefined()
  })
})
