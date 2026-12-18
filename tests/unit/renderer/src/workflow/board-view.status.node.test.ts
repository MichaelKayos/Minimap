import { describe, expect, it } from 'vitest'
import type { Ticket } from '@src/shared/workflow/model'
import { boardColumns } from '@src/renderer/src/workflow/board-view'
import { config, standardTickets, ticket } from '../components/workflow/workflow-fixture'

const options = { openOnly: false, showArchived: false, archivedCount: 0, archiveTitle: 'Archiv' }
const keep = (cards: Ticket[]): Ticket[] => cards
const numbersIn = (tickets: Ticket[], column: string): string[] =>
  boardColumns(config, tickets, options, keep)
    .find(({ id }) => id === column)!
    .cards.map(({ number }) => number)

describe('boardColumns: der Status vor `stage` (workflow-board/44)', () => {
  it('stellt ein ungeklärtes Ticket in „Klären“, auch wenn `stage` „Bauen“ nennt; mit neuem Status folgt es', () => {
    const five = ticket('05', { status: 'needs-info', stage: 'build' })
    expect(numbersIn([...standardTickets(), five], 'clarify')).toEqual(['03', '05'])
    expect(numbersIn([...standardTickets(), five], 'build')).toEqual([])
    const reviewed = { ...five, status: 'ready-for-human', stage: '' }
    expect(numbersIn([...standardTickets(), reviewed], 'verify')).toEqual(['05'])
  })
})
