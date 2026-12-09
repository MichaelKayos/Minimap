import { describe, expect, it } from 'vitest'
import { createPreviewTickets } from '../../../../src/main/explorer/preview-tickets'

const { issueTicket, targetOf } = createPreviewTickets()

describe('preview-tickets', () => {
  it('stellt ein Ticket aus, das sein Ziel kennt', () => {
    const target = { environmentPath: '/projekt', slot: 'primary', entry: 'index.html' } as const
    const issued = issueTicket(target)
    expect(issued.ticket).toMatch(/^[0-9a-f]{64}$/)
    expect(targetOf(issued.ticket)).toEqual(target)
    issued.dispose()
  })

  it('gibt derselben Datei in beiden Hälften je ein eigenes Ticket', () => {
    const primary = issueTicket({ environmentPath: '/projekt', slot: 'primary', entry: 'index.html' })
    const secondary = issueTicket({ environmentPath: '/projekt', slot: 'secondary', entry: 'index.html' })
    expect(primary.ticket).not.toBe(secondary.ticket)
    expect(targetOf(primary.ticket)?.slot).toBe('primary')
    expect(targetOf(secondary.ticket)?.slot).toBe('secondary')
    primary.dispose()
    secondary.dispose()
  })

  it('kennt ein beendetes Ticket nicht mehr, auch nach zweimal Beenden', () => {
    const issued = issueTicket({ environmentPath: '/projekt', slot: 'primary', entry: 'index.html' })
    issued.dispose()
    expect(targetOf(issued.ticket)).toBeUndefined()
    expect(() => issued.dispose()).not.toThrow()
  })

  it('kennt ein unbekanntes Ticket nicht', () => {
    expect(targetOf('unbekannt')).toBeUndefined()
  })
})
