import { describe, expect, it } from 'vitest'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { linkedSessions, sessionLookup } from '@src/shared/workflow/board'
import { sessionIdsIn } from '@src/shared/workflow/model'
import { featureInfo, readTicket, setField } from '@src/shared/workflow/markdown'
import { sid } from '@tests/fakes/session-id'

describe('Verknüpfung von Gemini-Sessions mit Tickets und Features', () => {
  it('speichert und liest Gemini-Session-UUIDs in sessions: von Ticket- und Feature-Frontmatter identisch zu Claude-Sessions', () => {
    const geminiId = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const claudeId = sid('a1b2c3d4-e5f6-4789-abcd-ef0123456789')

    expect(sessionIdsIn([geminiId, claudeId, geminiId, ''])).toEqual([geminiId, claudeId])

    // Ticket-Frontmatter schreiben und lesen
    const ticketSource = [
      '---',
      'stage: ready',
      'sessions:',
      `  - ${claudeId}`,
      '---',
      '',
      '# 04: Ticket mit Gemini-Session',
      ''
    ].join('\n')
    const updatedTicket = setField(ticketSource, 'sessions', [claudeId, geminiId])
    const ticketPath = childEntry(ROOT_ENTRY, '.scratch', 'gemini-integration', 'issues', '04-ticket.md')
    const parsedTicket = readTicket(ticketPath, updatedTicket, 'hash-1')
    expect(parsedTicket?.sessions).toEqual([claudeId, geminiId])

    // Feature-Frontmatter (spec.md) schreiben und lesen
    const featureSource = ['---', 'epic: ai', '---', '', '# Gemini Integration', ''].join('\n')
    const updatedFeature = setField(featureSource, 'sessions', [geminiId, claudeId])
    const parsedFeature = featureInfo('gemini-integration', updatedFeature)
    expect(parsedFeature.sessions).toEqual([geminiId, claudeId])

    // Dringlichkeitssortierung verknüpfter Sessions arbeitet anbieterunabhängig
    const list = [
      { id: claudeId, status: 'ended' as const },
      { id: geminiId, status: 'running' as const }
    ]
    const linked = linkedSessions(ticket({ sessions: [claudeId, geminiId] }), sessionLookup(list))
    expect(linked.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: geminiId, status: 'running' },
      { id: claudeId, status: 'ended' }
    ])
  })
})
