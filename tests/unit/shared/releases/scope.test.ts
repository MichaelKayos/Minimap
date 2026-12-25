import { describe, expect, it } from 'vitest'
import {
  countProgress,
  openReleaseCounts,
  openVersions,
  releaseEntries,
  releaseProgress,
  resolveEntries,
  resolveTickets,
  ticketsOf,
  type ReleaseBoard
} from '@src/shared/releases/scope'
import { feature } from '../../builders'
import { numbered, release } from '../../release-builders'

const updates1 = numbered('updates/01', { status: 'resolved' })
const updates2 = numbered('updates/02')
const farm1 = numbered('farm/01')
const other1 = numbered('other/01')

const board: ReleaseBoard = {
  features: [
    feature({ id: 'updates', epic: 'launch' }),
    feature({ id: 'farm', epic: 'launch' }),
    feature({ id: 'other', epic: 'nicht-eingetragen' }),
    feature({ id: 'leer' })
  ],
  tickets: [updates1, updates2, farm1, other1],
  epics: [{ id: 'launch' }, { id: 'ohne-features' }]
}

describe('resolveEntries: Umfang gegen das Board', () => {
  it('löst Epic, Feature und Ticket auf', () => {
    const scope = [
      { kind: 'epic', id: 'launch' },
      { kind: 'feature', id: 'updates' },
      { kind: 'ticket', id: 'other/01' }
    ] as const
    expect(resolveEntries(scope, board)).toEqual([
      { kind: 'epic', id: 'launch', found: true, tickets: [updates1, updates2, farm1] },
      { kind: 'feature', id: 'updates', found: true, tickets: [updates1, updates2] },
      { kind: 'ticket', id: 'other/01', found: true, tickets: [other1] }
    ])
  })

  it('ein Eintrag ohne Ziel heißt nicht gefunden', () => {
    const scope = [
      { kind: 'epic', id: 'weg' },
      { kind: 'feature', id: 'weg' },
      { kind: 'ticket', id: 'updates/99' }
    ] as const
    expect(resolveEntries(scope, board)).toEqual(scope.map((entry) => ({ ...entry, found: false, tickets: [] })))
  })

  it('findet ein Feature ohne Tickets, ein eingetragenes Epic ohne Features und eines, das nur Features nennen', () => {
    const scope = [
      { kind: 'feature', id: 'leer' },
      { kind: 'epic', id: 'ohne-features' },
      { kind: 'epic', id: 'nicht-eingetragen' }
    ] as const
    expect(resolveEntries(scope, board).map(({ found, tickets }) => [found, tickets.length])).toEqual([
      [true, 0],
      [true, 0],
      [true, 1]
    ])
  })

  it('zählt ein Ticket, das über mehrere Einträge kommt, einmal', () => {
    const scope = [
      { kind: 'epic', id: 'launch' },
      { kind: 'feature', id: 'updates' },
      { kind: 'ticket', id: 'updates/01' }
    ] as const
    expect(ticketsOf(resolveEntries(scope, board))).toEqual([updates1, updates2, farm1])
  })

  it('löst Ticket-Kennungen einer Liste wie follow_ups auf', () => {
    expect(resolveTickets(['updates/02', 'updates/99'], board)).toEqual([
      { kind: 'ticket', id: 'updates/02', found: true, tickets: [updates2] },
      { kind: 'ticket', id: 'updates/99', found: false, tickets: [] }
    ])
  })
})

describe('releaseProgress: Fortschritt', () => {
  const tickets = [
    numbered('updates/01', { status: 'resolved' }),
    numbered('updates/02', { status: 'archived', archivedFrom: 'resolved' }),
    numbered('updates/03', { status: 'ready-for-agent' }),
    numbered('updates/04', { status: 'wontfix' }),
    numbered('updates/05', { status: 'archived', archivedFrom: 'ready-for-agent' }),
    numbered('alt/01', { status: 'resolved' }),
    numbered('alt/02', { status: 'ready-for-agent' })
  ]
  const mixed: ReleaseBoard = {
    features: [feature({ id: 'updates' }), feature({ id: 'alt', sunset: true })],
    tickets,
    epics: []
  }

  it('zählt erledigte gegen alle; wontfix und archivierte, nicht erledigte sind verworfen (D12)', () => {
    const open = release({ scope: [{ kind: 'feature', id: 'updates' }], shipped: ['updates/03'] })
    expect(releaseProgress(open, mixed)).toEqual({ done: 2, total: 3, discarded: 2, missing: 0 })
  })

  it('verwirft alle Tickets eines eingestellten Features, auch erledigte (D12)', () => {
    const open = release({ scope: [{ kind: 'feature', id: 'alt' }] })
    expect(releaseProgress(open, mixed)).toEqual({ done: 0, total: 0, discarded: 2, missing: 0 })
  })

  it('ein Eintrag ohne Ziel zählt nicht im Nenner, nur als nicht gefunden', () => {
    const open = release({
      scope: [
        { kind: 'ticket', id: 'updates/01' },
        { kind: 'epic', id: 'weg' }
      ]
    })
    expect(releaseProgress(open, mixed)).toEqual({ done: 1, total: 1, discarded: 0, missing: 1 })
  })

  it('ein veröffentlichtes Release zählt aus shipped, nicht aus dem Umfang', () => {
    const released = release({
      status: 'released',
      scope: [{ kind: 'feature', id: 'updates' }],
      shipped: ['updates/01', 'updates/01', 'updates/02', 'updates/04', 'updates/05', 'updates/99', 'updates/99']
    })
    expect(releaseEntries(released, mixed).map(({ id }) => id)).toEqual([
      'updates/01',
      'updates/02',
      'updates/04',
      'updates/05',
      'updates/99'
    ])
    // Auch die verworfenen und das fehlende Ticket wurden ausgeliefert; doppelt genannt zählt es einmal.
    expect(releaseProgress(released, mixed)).toEqual({ shipped: 5 })
  })

  it('ein wieder geöffnetes ausgeliefertes Ticket ändert an einem veröffentlichten Release nichts (D30)', () => {
    const released = release({ status: 'released', shipped: ['updates/01', 'updates/02'] })
    const reopened = tickets.map((one) => (one.number === '01' ? { ...one, status: 'ready-for-agent' } : one))
    expect(releaseProgress(released, mixed)).toEqual({ shipped: 2 })
    expect(releaseProgress(released, { ...mixed, tickets: reopened })).toEqual({ shipped: 2 })
  })

  it('ein abgesagtes Release zählt weiter aus dem lebendigen Umfang', () => {
    const cancelled = release({ status: 'cancelled', scope: [{ kind: 'feature', id: 'updates' }] })
    expect(releaseProgress(cancelled, mixed)).toMatchObject({ done: 2, total: 3 })
  })

  it('zählt auch die Tickets eines einzelnen Eintrags', () => {
    const [entry] = resolveEntries([{ kind: 'feature', id: 'updates' }], mixed)
    expect(countProgress(entry?.tickets ?? [], mixed)).toEqual({ done: 2, total: 3, discarded: 2 })
  })
})

describe('openReleaseCounts: in wie vielen offenen Releases ein Ticket steht (D10)', () => {
  it('zählt nur offene Releases und jedes Release einmal', () => {
    const twice = [
      { kind: 'feature', id: 'updates' },
      { kind: 'ticket', id: 'updates/01' }
    ] as const
    const counts = openReleaseCounts(
      [
        release({ version: '0.1.0', status: 'planned', scope: twice }),
        release({ version: '0.2.0', status: 'in-progress', scope: [{ kind: 'ticket', id: 'updates/01' }] }),
        release({ version: '0.0.9', status: 'released', scope: twice, shipped: ['updates/01'] }),
        release({ version: '0.3.0', status: 'cancelled', scope: twice })
      ],
      board
    )
    expect(counts.get(updates1.path)).toBe(2)
    expect(counts.get(updates2.path)).toBe(1)
    expect(counts.has(farm1.path)).toBe(false)
  })
})

describe('openVersions: in welchen offenen Releases ein Eintrag steht (Festlegung 15)', () => {
  const versions = openVersions(
    [
      release({ version: '0.10.0', scope: [{ kind: 'ticket', id: 'updates/01' }] }),
      release({ version: '0.2.0', status: 'in-progress', scope: [{ kind: 'epic', id: 'launch' }] }),
      release({ version: '0.1.0', status: 'released', scope: [{ kind: 'ticket', id: 'updates/01' }] }),
      release({ version: '0.1.1', status: 'cancelled', scope: [{ kind: 'feature', id: 'other' }] }),
      release({ version: '0.3.0', scope: [{ kind: 'ticket', id: 'other/01' }] })
    ],
    board
  )

  it('nennt sie nach SemVer, die kleinste zuerst, auch über Feature und Epic', () => {
    expect(versions({ kind: 'ticket', id: 'updates/01' })).toEqual(['0.2.0', '0.10.0'])
    expect(versions({ kind: 'feature', id: 'farm' })).toEqual(['0.2.0'])
    expect(versions({ kind: 'epic', id: 'launch' })).toEqual(['0.2.0'])
  })

  it('ein Feature oder Epic ist nicht eingeplant, weil es ein Ticket darin ist; abgesagt zählt nicht', () => {
    expect(versions({ kind: 'ticket', id: 'other/01' })).toEqual(['0.3.0'])
    expect(versions({ kind: 'feature', id: 'other' })).toEqual([])
    expect(versions({ kind: 'epic', id: 'nicht-eingetragen' })).toEqual([])
  })
})
