import { describe, expect, it } from 'vitest'
import { feature, ticket } from '../../../builders'
import { linkLabel, linkRows } from '@src/renderer/src/sessions/new-session-link'

const alpha = feature({ id: 'alpha', title: 'Alpha' })
const beta = feature({ id: 'beta', title: 'Beta', sessions: ['alt'] })
const eingestellt = feature({ id: 'alt', title: 'Alt', sunset: true })
const t = (owner: string, number: string, fields: Parameters<typeof ticket>[0] = {}) =>
  ticket({ feature: owner, number, path: `.scratch/${owner}/issues/${number}-x.md`, title: `T${number}`, ...fields })
const tickets = [t('alpha', '02'), t('alpha', '01'), t('beta', '03', { sessions: ['alt'] }), t('alt', '01')]

describe('linkRows', () => {
  it('reiht je Feature das Feature als wählbare Zeile und seine offenen Tickets nach Nummer, ohne eingestellte', () => {
    const rows = linkRows([alpha, beta, eingestellt], tickets, '')
    expect(rows.map(({ kind, group, title }) => [kind, group, title])).toEqual([
      ['feature', undefined, 'Alpha'],
      ['ticket', undefined, 'T01'],
      ['ticket', undefined, 'T02'],
      ['feature', undefined, 'Beta'],
      ['ticket', undefined, 'T03']
    ])
  })

  it('macht aus einem Feature `{ feature }` und aus einem Ticket `{ path }` ohne Spalte, mit Statuswort', () => {
    const [feat, first] = linkRows([alpha], tickets, '')
    expect(feat!.link).toEqual({ feature: 'alpha' })
    expect(feat!.statusLabel).toBe('')
    expect(first!.link).toEqual({ path: '.scratch/alpha/issues/01-x.md' })
    expect(first!.statusLabel).toBeTruthy()
  })

  it('filtert wie „Verknüpfen …“; trifft er nur Tickets, steht das Feature als Überschrift ohne Wahl darüber', () => {
    expect(linkRows([alpha, beta], tickets, '#02').map(({ kind, group, number }) => [kind, group, number])).toEqual([
      ['ticket', 'Alpha', '#02']
    ])
    expect(linkRows([alpha, beta], tickets, 'beta')).toHaveLength(2)
    expect(linkRows([alpha, beta], tickets, 'nichts')).toEqual([])
  })
})

describe('linkLabel', () => {
  it('nennt Feature, Ticket mit Feature und Nummer, sonst den Pfad', () => {
    expect(linkLabel(undefined, [alpha], tickets)).toBe('')
    expect(linkLabel({ feature: 'alpha' }, [alpha], tickets)).toBe('Alpha')
    expect(linkLabel({ feature: 'weg' }, [alpha], tickets)).toBe('weg')
    expect(linkLabel({ path: '.scratch/alpha/issues/02-x.md' }, [alpha], tickets)).toBe('Alpha #02 T02')
    expect(linkLabel({ path: 'neu.md', stage: 'x' }, [alpha], tickets)).toBe('neu.md')
  })

  it('nennt ein Epic aus „Neue Session in diesem Epic“ beim Titel, ein nicht eingetragenes bei der ID (kosten/13)', () => {
    const epics = [{ id: 'farm', title: 'Farm' }]
    expect(linkLabel({ epic: 'farm' }, [alpha], tickets, epics)).toBe('Farm')
    expect(linkLabel({ epic: 'stadt' }, [alpha], tickets, epics)).toBe('stadt')
  })
})
