/** Was ein Hinweis an einem Ticket bekommt (erweiterungen/26, Entscheidung 7): `TicketRef`. */
import { describe, expect, it } from 'vitest'
import { shownRoot, ticketRef } from '@src/shared/workflow/ticket-ref'

const path = '.scratch/workflow/issues/07-board.md'

describe('ticketRef (erweiterungen/26)', () => {
  it('Bereich und Nummer aus dem Pfad; gezeigt im Hauptordner', () => {
    const ref = ticketRef(path, '/repo', 'board')
    expect(ref).toEqual({ path, shown: `/repo/${path}`, feature: 'workflow', number: '07', place: 'board' })
    expect(shownRoot(ref)).toBe('/repo')
  })

  it('gezeigt im Worktree; ein Trennzeichen am Ende zählt nicht', () => {
    const ref = ticketRef(path, '/repo.worktrees/alpha/', 'copy')
    expect(ref.shown).toBe(`/repo.worktrees/alpha/${path}`)
    expect(shownRoot(ref)).toBe('/repo.worktrees/alpha')
  })

  it('mit \\ (Windows) bleibt die Wurzel, wie sie war', () => {
    const ref = ticketRef(path, 'C:\\repo.worktrees\\alpha\\', 'details')
    expect(shownRoot(ref)).toBe('C:\\repo.worktrees\\alpha')
  })

  it('ein Pfad, der kein Ticket ist: Bereich und Nummer leer', () => {
    expect(ticketRef('notizen.md', '/repo', 'copy')).toMatchObject({ feature: '', number: '' })
  })
})
