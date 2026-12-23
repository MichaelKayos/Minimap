// Ticket 19 (Q44): Eine Interaktion hängt automatisch an Feature und Ticket ihrer Session und von Hand an weiteren;
// beides erscheint an Feature und Ticket. Gespeicherte Verknüpfungen werden geprüft gelesen.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  linksFeature,
  linksOf,
  linksTicket,
  linkTargetSchema,
  MAX_MANUAL_LINKS,
  readManualLinks
} from '@src/shared/interactions/links'

const tickets = [
  { path: '.scratch/board/issues/19-projekt.md', feature: 'board', sessions: ['s1'] },
  { path: '.scratch/board/issues/20-studio.md', feature: 'board', sessions: [] },
  { path: '.scratch/andere/issues/01-a.md', feature: 'andere', sessions: ['s2'] }
]
const features = [
  { id: 'board', sessions: [] },
  { id: 'andere', sessions: ['s1'] }
]

describe('Verknüpfungen mit Feature und Ticket (Ticket 19)', () => {
  it('hängt automatisch an Ticket und Feature der Session, von Hand an weiteren, ohne Doppelte', () => {
    const manual = [
      { kind: 'ticket', path: '.scratch/board/issues/20-studio.md' },
      { kind: 'ticket', path: '.scratch/board/issues/19-projekt.md' }
    ] as const
    expect(linksOf(['s1'], manual, tickets, features)).toEqual([
      { target: { kind: 'feature', feature: 'andere' }, source: 'auto' },
      { target: { kind: 'ticket', path: '.scratch/board/issues/19-projekt.md' }, source: 'auto' },
      { target: { kind: 'ticket', path: '.scratch/board/issues/20-studio.md' }, source: 'manual' }
    ])
    expect(linksOf(['s9'], [], tickets, features)).toEqual([])
    // Nach `/bg` hängt das Ticket noch an der früheren ID der Session.
    expect(linksOf(['s9', 's2'], [], tickets, features)).toEqual([
      { target: { kind: 'ticket', path: '.scratch/andere/issues/01-a.md' }, source: 'auto' }
    ])
  })

  it('erscheint am Ticket und an seinem Feature, auch wenn das Board das Ticket nicht mehr kennt', () => {
    const [byTicket, byFeature] = [
      { target: { kind: 'ticket', path: '.scratch/board/issues/19-projekt.md' }, source: 'auto' },
      { target: { kind: 'feature', feature: 'andere' }, source: 'manual' }
    ] as const
    expect(linksTicket(byTicket, '.scratch/board/issues/19-projekt.md')).toBe(true)
    expect(linksTicket(byFeature, '.scratch/board/issues/19-projekt.md')).toBe(false)
    expect(linksFeature(byTicket, 'board', tickets)).toBe(true)
    expect(linksFeature(byTicket, 'andere', tickets)).toBe(false)
    expect(linksFeature(byFeature, 'andere', tickets)).toBe(true)
    const gone = { target: { kind: 'ticket', path: '.scratch/weg/issues/03-x.md' }, source: 'manual' } as const
    expect(linksFeature(gone, 'weg', tickets)).toBe(true)
  })

  it.each([
    ['absolut', '/x/issues/01-a.md'],
    ['nach oben', '../x/issues/01-a.md'],
    ['Punkt', '.scratch/./issues/01-a.md'],
    ['kein Ticket', '.scratch/x/spec.md'],
    ['ohne Nummer', '.scratch/x/issues/a.md'],
    ['Rückstrich', '.scratch\\x\\issues\\01-a.md']
  ])('lehnt einen fremden Ticketpfad ab: %s', (_name, path) => {
    expect(v.is(linkTargetSchema, { kind: 'ticket', path })).toBe(false)
  })

  it('nimmt ein Feature nur als Ordnernamen an', () => {
    expect(v.is(linkTargetSchema, { kind: 'feature', feature: 'agent-driven-interactions' })).toBe(true)
    for (const feature of ['', '..', 'a/b', 'a\\b'])
      expect(v.is(linkTargetSchema, { kind: 'feature', feature })).toBe(false)
  })

  it('liest Gespeichertes geprüft: Ungültiges und Doppeltes fällt weg, höchstens die Obergrenze', () => {
    const ticket = { kind: 'ticket', path: '.scratch/a/issues/01-a.md' }
    expect(readManualLinks([ticket, ticket, { kind: 'epic', id: 'x' }, 'kaputt'])).toEqual([ticket])
    expect(readManualLinks({ kind: 'feature' })).toEqual([])
    const many = Array.from({ length: MAX_MANUAL_LINKS + 3 }, (_, index) => ({ kind: 'feature', feature: `f${index}` }))
    expect(readManualLinks(many)).toHaveLength(MAX_MANUAL_LINKS)
  })
})
