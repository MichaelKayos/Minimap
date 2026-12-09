import { describe, expect, it } from 'vitest'
import { feature, ticket } from '../../../../builders'
import {
  anyOpenTicket,
  firstLinkable,
  linkGroups,
  matchesTicket
} from '../../../../../../src/renderer/src/components/workflow/link-ticket'

const alpha = feature({ id: 'alpha', title: 'Alpha' })
const beta = feature({ id: 'beta', title: 'Beta Ändern' })
const eingestellt = feature({ id: 'alt', title: 'Alt', sunset: true })
const t = (feature: string, number: string, fields: Parameters<typeof ticket>[0] = {}) =>
  ticket({ feature, number, path: `.scratch/${feature}/issues/${number}-x.md`, title: `T${number}`, ...fields })

describe('matchesTicket', () => {
  it('trifft Nummer mit und ohne #, Titel und beachtet keine Großschreibung', () => {
    const one = { number: '02', title: 'Vier Wörter' }
    expect(matchesTicket(one, '')).toBe(true)
    expect(matchesTicket(one, '#02')).toBe(true)
    expect(matchesTicket(one, '02')).toBe(true)
    expect(matchesTicket(one, 'wörter')).toBe(true)
    expect(matchesTicket(one, '03')).toBe(false)
  })
})

describe('linkGroups', () => {
  const tickets = [
    t('alpha', '03'),
    t('alpha', '01'),
    t('beta', '02'),
    t('alt', '01'),
    t('alpha', '04', { status: 'resolved' }),
    t('alpha', '05', { status: 'archived' })
  ]

  it('gruppiert nach Feature, ordnet nach Nummer und lässt Geschlossenes und eingestellte Features weg', () => {
    const groups = linkGroups([alpha, beta, eingestellt], tickets, 's', '')
    expect(groups.map(({ feature: f }) => f.id)).toEqual(['alpha', 'beta'])
    expect(groups[0]!.tickets.map(({ number }) => number)).toEqual(['01', '03'])
  })

  it('lässt Tickets weg, die schon an der Session hängen, und Gruppen ohne Tickets', () => {
    const linked = [t('alpha', '01', { sessions: ['s'] }), t('beta', '02', { sessions: ['s'] })]
    expect(linkGroups([alpha, beta], linked, 's', '')).toEqual([])
    expect(linkGroups([alpha, beta], linked, 'andere', '').map(({ feature: f }) => f.id)).toEqual(['alpha', 'beta'])
  })

  it('filtert nach Ticket oder Feature-Name', () => {
    expect(linkGroups([alpha, beta], tickets, 's', ' #02 ').map(({ feature: f }) => f.id)).toEqual(['beta'])
    expect(linkGroups([alpha, beta], tickets, 's', 'beta').map(({ feature: f }) => f.id)).toEqual(['beta'])
    expect(linkGroups([alpha, beta], tickets, 's', 'ALPHA')[0]!.tickets).toHaveLength(2)
    expect(linkGroups([alpha, beta], tickets, 's', 'xyz')).toEqual([])
  })

  it('nimmt das erste Ticket der ersten Gruppe für Enter', () => {
    expect(firstLinkable(linkGroups([alpha, beta], tickets, 's', ''))?.number).toBe('01')
    expect(firstLinkable([])).toBeUndefined()
  })
})

describe('anyOpenTicket', () => {
  it('zählt nur offene Tickets in Features, die nicht eingestellt sind', () => {
    expect(anyOpenTicket([alpha], [t('alpha', '01')])).toBe(true)
    expect(anyOpenTicket([alpha], [t('alpha', '01', { status: 'resolved' })])).toBe(false)
    expect(anyOpenTicket([eingestellt], [t('alt', '01')])).toBe(false)
    expect(anyOpenTicket([], [])).toBe(false)
  })
})
