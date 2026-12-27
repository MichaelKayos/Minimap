/** Tickets über ihre Kennung nennen und finden (releases/10 und 12). */
import { describe, expect, it } from 'vitest'
import { chosenLabel, referenceOf, ticketChoices } from '@src/renderer/src/workflow/release-tickets'
import type { ReleaseSource } from '@src/renderer/src/workflow/releases-view'
import { feature } from '../../../builders'
import { numbered } from '../../../release-builders'

const source: ReleaseSource = {
  features: [feature({ id: 'farm', title: 'Farm' })],
  tickets: [
    numbered('farm/01', { title: 'Felder', status: 'resolved' }),
    numbered('farm/02', { title: 'Tiere füttern', type: 'bug' }),
    numbered('farm/03', { title: 'Wetter', status: 'wontfix' })
  ],
  epics: [],
  doneInMain: [],
  sessionState: () => 'none'
}

const ids = (query: string, limit = 50, except?: string[]): string[] =>
  ticketChoices(query, source, limit, except).map(({ id }) => id)

describe('ticketChoices', () => {
  it('findet jedes Wort in Kennung oder Titel, gleich in welcher Reihenfolge und Schreibweise', () => {
    expect(ids('TIERE farm')).toEqual(['farm/02'])
    expect(ids('#01')).toEqual(['farm/01'])
    expect(ids('tiere wetter')).toEqual([])
  })

  it('zeigt ohne Suche alle, auch erledigte, bis zur Grenze und ohne die ausgenommenen', () => {
    expect(ids(' ')).toEqual(['farm/01', 'farm/02', 'farm/03'])
    expect(ids('', 2)).toEqual(['farm/01', 'farm/02'])
    expect(ids('', 50, ['farm/01'])).toEqual(['farm/02', 'farm/03'])
  })

  it('bietet kein Ticket an, dessen Kennung nicht in einer Release-Datei stehen kann', () => {
    const odd = { ...source, tickets: [numbered('farm/1', { title: 'Zaun' })] }
    expect(ticketChoices('', odd, 50)).toEqual([])
  })
})

it('nennt ein Ticket mit Kennung und Titel, ein fehlendes nur mit Kennung, ohne Wahl nichts', () => {
  expect(chosenLabel('farm/02', source)).toBe('farm #02 Tiere füttern')
  expect(chosenLabel('farm/09', source)).toBe('farm #09')
  expect(chosenLabel(undefined, source)).toBe('')
  expect(referenceOf('weg/03', source)).toBe('weg #03')
})
