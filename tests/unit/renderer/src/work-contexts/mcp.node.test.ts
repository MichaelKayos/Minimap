import { describe, expect, it } from 'vitest'
import { mcpCandidates, mcpRows } from '@src/renderer/src/work-contexts/mcp'
import type { Session } from '@src/shared/session'
import type { McpBinding } from '@src/shared/work-contexts/mcp-access'
import { sid } from '@tests/fakes/session-id'

const t1 = sid('11111111-1111-4111-8111-111111111111')
const t2 = sid('22222222-2222-4222-8222-222222222222')
const n1 = sid('33333333-3333-4333-8333-333333333333')
const session = (id: typeof t1, kind?: 'native'): Session => ({ id, cwd: '/a', lastActivity: 1, archived: false, kind })
const binding = (id: string, on: string, state: McpBinding['state'], created: number, config?: string): McpBinding => ({
  id: `00000000-0000-4000-8000-00000000000${id}`,
  session: on,
  state,
  created,
  ...(config ? { config } : {})
})

describe('Lokaler MCP-Zugang in der Rechteansicht (Ticket 69)', () => {
  it('zeigt je Session die jüngste Bindung mit den Aktionen ihres Zustands', () => {
    const sessions = [session(t1), session(t2)]
    const rows = mcpRows(
      [
        binding('1', t1, 'revoked', 1),
        binding('2', t1, 'connected', 5),
        binding('3', t2, 'waiting', 3, '/daten/x.json')
      ],
      sessions
    )
    expect(rows.map((row) => [row.binding.session, row.binding.state, row.grant, row.revoke])).toEqual([
      [t1, 'connected', true, true],
      [t2, 'waiting', false, true]
    ])
    expect(mcpRows([binding('4', t2, 'ended', 1)], [])[0]).toMatchObject({
      session: undefined,
      grant: false,
      revoke: false
    })
  })

  it('bietet Terminal-Sessions ohne lebende Bindung an; neu aktivierbar nur, wenn mit Zugang gestartet', () => {
    const sessions = [
      session(t1),
      session(t2),
      session(n1, 'native'),
      { ...session(t1), id: sid('44444444-4444-4444-8444-444444444444'), archived: true }
    ]
    expect(mcpCandidates([binding('1', t1, 'waiting', 1), binding('2', t2, 'ended', 1)], sessions)).toEqual([
      { session: sessions[1], ready: true }
    ])
    // Eine laufende Session ohne Start mit Zugang: erst mit neuem Start.
    expect(mcpCandidates([], [session(t1)])).toEqual([{ session: session(t1), ready: false }])
  })
})
