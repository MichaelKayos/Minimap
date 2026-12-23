import { describe, expect, it } from 'vitest'
import { assignCosts, withStarted, type AssignmentInput } from '@src/shared/costs/assignment'
import type { Feature, Ticket } from '@src/shared/workflow/model'
import { feature as buildFeature, ticket as buildTicket } from '@tests/unit/builders'
import { sid, sids } from '@tests/fakes/session-id'

const A = sid('a')
const B = sid('b')
const C = sid('c')
const D = sid('d')

function ticket(path: string, sessions: string[], fields: Partial<Ticket> = {}): Ticket {
  const feature = path.split('/')[1]!
  return buildTicket({ path, feature, sessions, ...fields })
}

function feature(id: string, fields: { epic?: string; sessions?: string[] } = {}): Feature {
  return buildFeature({ id, path: `.scratch/${id}`, title: id, ...fields })
}

const T1 = '.scratch/alpha/issues/01-a.md'
const T2 = '.scratch/alpha/issues/02-b.md'
const T3 = '.scratch/beta/issues/01-c.md'

function input(fields: Partial<AssignmentInput> = {}): AssignmentInput {
  return {
    sessions: [A, B, C, D],
    tickets: [],
    features: [feature('alpha'), feature('beta')],
    epics: [],
    epicLinks: {},
    startedFrom: {},
    ...fields
  }
}

describe('Zuordnung zu Ticket, Feature und Ordner', () => {
  it('hängt eine Session über `sessions:` an ihr Ticket und über den Pfad an Feature und Ordner', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'])] }))
    expect(result.tickets[T1]?.sessions).toEqual([A])
    expect(result.tickets[T1]?.feature).toBe('alpha')
    expect(result.features['alpha']?.sessions).toEqual([A])
    expect(result.features['alpha']?.tickets).toEqual([T1])
    expect(result.features['beta']?.sessions).toEqual([])
    expect(result.folder).toEqual([A, B, C, D])
    expect(result.sessions[A]).toMatchObject({ tickets: [T1], features: ['alpha'], epics: [] })
  })

  it('zählt eine Session am Feature selbst im Feature, aber bei keinem Ticket und nicht unter „Ohne Ticket“', () => {
    const result = assignCosts(
      input({ tickets: [ticket(T1, [])], features: [feature('alpha', { sessions: ['b'] }), feature('beta')] })
    )
    expect(result.features['alpha']?.sessions).toEqual([B])
    expect(result.features['alpha']?.direct).toEqual([B])
    expect(result.tickets[T1]?.sessions).toEqual([])
    expect(result.withoutTicket).not.toContain(B)
    expect(result.sessions[B]).toMatchObject({ tickets: [], features: ['alpha'], directFeatures: ['alpha'] })
  })

  it('zählt eine Session an mehreren Tickets bei jedem voll, im Feature und im Ordner einmal', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a']), ticket(T2, ['a'])] }))
    expect(result.tickets[T1]?.sessions).toEqual([A])
    expect(result.tickets[T2]?.sessions).toEqual([A])
    expect(result.sessions[A]?.tickets).toEqual([T1, T2])
    expect(result.features['alpha']?.sessions).toEqual([A])
    expect(result.folder.filter((id) => id === A)).toHaveLength(1)
  })

  it('zählt eine Session an Tickets verschiedener Features bei jedem Feature einmal', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a']), ticket(T2, ['a']), ticket(T3, ['a'])] }))
    expect(result.features['alpha']?.sessions).toEqual([A])
    expect(result.features['beta']?.sessions).toEqual([A])
    expect(result.sessions[A]?.features).toEqual(['alpha', 'beta'])
  })

  it('zählt archivierte und geschlossene Tickets weiter mit', () => {
    const result = assignCosts(
      input({
        tickets: [
          ticket(T1, ['a'], { status: 'archived', archivedFrom: 'resolved' }),
          ticket(T2, ['b'], { status: 'resolved' })
        ]
      })
    )
    expect(result.tickets[T1]?.sessions).toEqual([A])
    expect(result.tickets[T2]?.sessions).toEqual([B])
    expect(result.withoutTicket).toEqual([C, D])
  })

  it('gibt die Sessions eines gelöschten Tickets an „Ohne Ticket“ zurück', () => {
    const before = assignCosts(input({ tickets: [ticket(T1, ['a'])] }))
    const after = assignCosts(input({ tickets: [] }))
    expect(before.withoutTicket).not.toContain(A)
    expect(after.withoutTicket).toContain(A)
    expect(after.tickets[T1]).toBeUndefined()
  })

  it('legt Sessions ohne Ticket, Feature und Epic unter „Ohne Ticket“, auch Fremde Sessions', () => {
    // Fremde Sessions unterscheiden sich hier nicht: Sie haben nur keine Verknüpfung.
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'])] }))
    expect(result.withoutTicket).toEqual([B, C, D])
    expect(result.sessions[D]).toMatchObject({ tickets: [], features: [], epics: [] })
  })

  it('übergeht verknüpfte Sessions, deren Verbrauch nicht bekannt ist', () => {
    const result = assignCosts(input({ sessions: [A], tickets: [ticket(T1, ['a', 'z'])] }))
    expect(result.tickets[T1]?.sessions).toEqual([A])
    expect(Object.keys(result.sessions)).toEqual([A])
  })
})

describe('Ticket-Typ', () => {
  it('trägt den Typ jedes Tickets, ohne Angabe `task`', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'], { type: 'bug' }), ticket(T2, ['b'])] }))
    expect(result.tickets[T1]?.type).toBe('bug')
    expect(result.tickets[T2]?.type).toBe('task')
  })

  it('zählt eine Session an Tickets verschiedener Typen bei jedem Typ einmal', () => {
    const result = assignCosts(
      input({
        tickets: [
          ticket(T1, ['a'], { type: 'bug' }),
          ticket(T2, ['a', 'b'], { type: 'task' }),
          ticket(T3, ['a'], { type: 'task' })
        ]
      })
    )
    expect(result.types).toEqual({ bug: [A], task: [A, B] })
  })

  it('nimmt einen leeren Typ als `task`', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'], { type: '' })] }))
    expect(result.types).toEqual({ task: [A] })
  })
})

describe('Epic', () => {
  const epics = [{ id: 'farm', title: 'Farm', description: '', features: [] }]

  it('zählt im Epic jede Session einmal, auch an mehreren seiner Features', () => {
    const result = assignCosts(
      input({
        tickets: [ticket(T1, ['a']), ticket(T3, ['a', 'b'])],
        features: [feature('alpha', { epic: 'farm' }), feature('beta', { epic: 'farm' })],
        epics
      })
    )
    expect(result.epics['farm']?.sessions).toEqual([A, B])
    expect(result.epics['farm']?.features).toEqual(['alpha', 'beta'])
    expect(result.sessions[A]?.epics).toEqual(['farm'])
  })

  it('zählt mit dem Epic verknüpfte Sessions im Epic und nicht unter „Ohne Ticket“', () => {
    const result = assignCosts(input({ epics, epicLinks: { farm: [C] } }))
    expect(result.epics['farm']?.sessions).toEqual([C])
    expect(result.epics['farm']?.direct).toEqual([C])
    expect(result.withoutTicket).not.toContain(C)
    expect(result.sessions[C]).toMatchObject({ epics: ['farm'], directEpics: ['farm'], features: [] })
  })

  it('legt Features ohne Epic unter „Ohne Epic“', () => {
    const result = assignCosts(
      input({
        tickets: [ticket(T1, ['a']), ticket(T3, ['b'])],
        features: [feature('alpha', { epic: 'farm' }), feature('beta')],
        epics
      })
    )
    expect(result.withoutEpic).toEqual({ features: ['beta'], sessions: [B] })
  })

  it('kennt ein Epic, das nur an einem Feature steht', () => {
    const result = assignCosts(
      input({
        tickets: [ticket(T1, ['a'])],
        features: [feature('alpha', { epic: 'wild' }), feature('beta')],
        epicLinks: { wild: [B] }
      })
    )
    expect(result.epics['wild']?.sessions).toEqual([A, B])
  })

  it('gibt die Sessions eines gelöschten oder unbekannten Epics an „Ohne Ticket“ zurück', () => {
    const result = assignCosts(input({ epics, epicLinks: { gone: [C], farm: [D] } }))
    expect(result.epics['gone']).toBeUndefined()
    expect(result.withoutTicket).toContain(C)
    expect(result.withoutTicket).not.toContain(D)
    expect(result.sessions[C]?.epics).toEqual([])
  })
})

describe('Gestartet aus', () => {
  it('lässt eine gestartete Session ohne eigenes Ticket das Ticket ihrer startenden erben', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'], { type: 'bug' })], startedFrom: { b: A } }))
    expect(result.tickets[T1]?.sessions).toEqual([A, B])
    expect(result.features['alpha']?.sessions).toEqual([A, B])
    expect(result.types).toEqual({ bug: [A, B] })
    expect(result.withoutTicket).not.toContain(B)
    expect(result.sessions[B]).toMatchObject({ tickets: [T1], startedFrom: A, inheritedFrom: A })
  })

  it('führt die gestartete Session als eigenen Posten unter der startenden, ohne doppelt zu zählen', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'])], startedFrom: { b: A, c: B } }))
    expect(result.sessions[A]?.started).toEqual([B])
    expect(result.sessions[B]?.started).toEqual([C])
    expect(withStarted(result, A)).toEqual([A, B, C])
    expect(result.tickets[T1]?.sessions).toEqual([A, B, C])
  })

  it('behält das eigene Ticket einer gestarteten Session', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a']), ticket(T3, ['b'])], startedFrom: { b: A } }))
    expect(result.tickets[T1]?.sessions).toEqual([A])
    expect(result.sessions[B]?.tickets).toEqual([T3])
    expect(result.sessions[B]?.inheritedFrom).toBeUndefined()
    expect(result.sessions[A]?.started).toEqual([B])
  })

  it('lässt eine gestartete Session ohne Verknüpfung der startenden unter „Ohne Ticket“', () => {
    const result = assignCosts(input({ startedFrom: { b: A } }))
    expect(result.withoutTicket).toEqual([A, B, C, D])
    expect(result.sessions[B]?.inheritedFrom).toBeUndefined()
  })

  it('hält bei einem Kreis aus Starts an', () => {
    const result = assignCosts(input({ startedFrom: { a: B, b: A } }))
    expect(result.withoutTicket).toEqual([A, B, C, D])
    expect(withStarted(result, A)).toEqual([A, B])
  })
})

describe('Frühere IDs einer Session', () => {
  it('findet ein Ticket, das die frühere ID nennt, auch für das Transkript unter der heutigen', () => {
    const result = assignCosts(input({ tickets: [ticket(T1, ['a'])], continuations: [{ id: B, replaces: sids('a') }] }))
    expect(result.tickets[T1]?.sessions).toEqual([A, B])
    expect(result.withoutTicket).toEqual([C, D])
  })
})
