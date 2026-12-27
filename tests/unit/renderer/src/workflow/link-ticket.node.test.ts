import { describe, expect, it } from 'vitest'
import { feature, ticket } from '../../../builders'
import { anyLinkable, firstLinkable, linkGroups, matchesTicket } from '@src/renderer/src/workflow/link-ticket'
import { sid } from '@tests/fakes/session-id'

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
    const groups = linkGroups([alpha, beta, eingestellt], tickets, sid('s'), '')
    expect(groups.map(({ feature: f }) => f.id)).toEqual(['alpha', 'beta'])
    expect(groups[0]!.tickets.map(({ number }) => number)).toEqual(['01', '03'])
  })

  it('lässt Tickets weg, die schon an der Session hängen; das Feature selbst bleibt wählbar', () => {
    const linked = [t('alpha', '01', { sessions: ['s'] }), t('beta', '02', { sessions: ['s'] })]
    const groups = linkGroups([alpha, beta], linked, sid('s'), '')
    expect(groups.map(({ feature: f, offerFeature, tickets: found }) => [f.id, offerFeature, found.length])).toEqual([
      ['alpha', true, 0],
      ['beta', true, 0]
    ])
    expect(linkGroups([alpha, beta], linked, sid('andere'), '').map(({ tickets: found }) => found.length)).toEqual([
      1, 1
    ])
  })

  it('bietet ein Feature ohne offenes Ticket an, eines mit der Session daran nicht (sessions/54)', () => {
    const leer = feature({ id: 'leer', title: 'Leer' })
    expect(linkGroups([leer], [], sid('s'), '').map(({ feature: f }) => f.id)).toEqual(['leer'])
    const daran = feature({ id: 'leer', title: 'Leer', sessions: ['s'] })
    expect(linkGroups([daran], [], sid('s'), '')).toEqual([])
    expect(linkGroups([daran], [t('leer', '01')], sid('s'), '')[0]).toMatchObject({ offerFeature: false })
  })

  it('bietet einer neuen Session ohne ID alles an, auch was an anderen Sessions hängt (sessions/60)', () => {
    const daran = feature({ id: 'leer', title: 'Leer', sessions: ['s'] })
    const groups = linkGroups([daran], [t('leer', '01', { sessions: ['s'] })], undefined, '')
    expect(groups).toMatchObject([{ offerFeature: true, tickets: [{ number: '01' }] }])
  })

  it('filtert nach Ticket oder Feature-Name; nur ein getroffenes Feature ist selbst wählbar', () => {
    expect(linkGroups([alpha, beta], tickets, sid('s'), ' #02 ').map(({ feature: f }) => f.id)).toEqual(['beta'])
    expect(linkGroups([alpha, beta], tickets, sid('s'), ' #02 ')[0]!.offerFeature).toBe(false)
    expect(linkGroups([alpha, beta], tickets, sid('s'), 'beta')[0]!.offerFeature).toBe(true)
    expect(linkGroups([alpha, beta], tickets, sid('s'), 'beta').map(({ feature: f }) => f.id)).toEqual(['beta'])
    expect(linkGroups([alpha, beta], tickets, sid('s'), 'ALPHA')[0]!.tickets).toHaveLength(2)
    expect(linkGroups([alpha, beta], tickets, sid('s'), 'xyz')).toEqual([])
  })

  it('nimmt für Enter den ersten Eintrag der ersten Gruppe: das Feature selbst, sonst sein erstes Ticket', () => {
    expect(firstLinkable(linkGroups([alpha, beta], tickets, sid('s'), ''))).toEqual({ kind: 'feature', id: 'alpha' })
    expect(firstLinkable(linkGroups([alpha, beta], tickets, sid('s'), '#03'))).toEqual({
      kind: 'ticket',
      path: '.scratch/alpha/issues/03-x.md'
    })
    expect(firstLinkable([])).toBeUndefined()
  })
})

describe('anyLinkable', () => {
  it('zählt Features, die nicht eingestellt sind, auch ohne offenes Ticket', () => {
    expect(anyLinkable([alpha])).toBe(true)
    expect(anyLinkable([eingestellt])).toBe(false)
    expect(anyLinkable([])).toBe(false)
  })
})
