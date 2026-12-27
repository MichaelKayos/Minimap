// Der Server `minimap` im Thread von Codex (agenten-zugriff/27, vorher agent-driven-interactions/41): Der Status zählt
// nur mit genau ihm und den Werkzeugen der Agenten-API, und die Fähigkeit „Interaktionen“ folgt aus ihren Operationen.
import { describe, expect, it, vi } from 'vitest'
import { codexCapabilities } from '@src/main/adapters/codex/catalogue'
import { interactionsSupport, offeredBy, reportThreadServer } from '@src/main/adapters/codex/thread-server'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import type { NativeReply } from '@src/main/ports/native-agent-provider'

/** Ein Rpc, dessen `mcpServerStatus/list` die gegebene Antwort liefert. */
function statusRpc(reply: NativeReply<unknown>) {
  const call = vi.fn(async () => reply)
  return { rpc: { call } as unknown as Pick<Rpc, 'call'>, call }
}
const listed = (tools: string[], name = 'minimap', runtimeStatus = 'connected') => ({
  value: { data: [{ name, runtimeStatus, tools: Object.fromEntries(tools.map((tool) => [tool, { name: tool }])) }] }
})

describe('Status des Servers im Thread', () => {
  it('fragt mit Thread und Servername, ohne die Verbindung bei Zeitablauf zu schließen', async () => {
    const { rpc, call } = statusRpc(listed(['view_show']))
    expect(await reportThreadServer(rpc, 't1')).toBe('connected')
    expect(call).toHaveBeenCalledWith(
      'mcpServerStatus/list',
      { threadId: 't1', serverName: 'minimap', detail: 'toolsAndAuthOnly' },
      true
    )
  })

  it.each([
    ['mit den Interaktionsseiten', listed(['view_show', 'interactions_create']), 'interactions'],
    ['ohne Eintrag', { value: { data: [] } }, 'missing'],
    ['nur ein fremder Server', listed(['view_show'], 'fremd'), 'missing'],
    ['ein fremdes Werkzeug unter dem Namen', listed(['view_show', 'shell']), 'missing'],
    ['ohne Werkzeuge', listed([]), 'missing'],
    ['nicht verbunden', listed(['view_show'], 'minimap', 'starting'), 'missing'],
    ['eine Abweisung', { reason: 'failed' }, 'missing'],
    ['eine unlesbare Antwort', { value: { servers: [] } }, 'missing']
  ] as const)('%s: %s', async (_name, reply, outcome) => {
    expect(await reportThreadServer(statusRpc(reply).rpc, 't1')).toBe(outcome)
  })
})

describe('Fähigkeit', () => {
  it('Codex meldet sie ohne qualifizierten Server als nicht unterstützt', async () => {
    const rpc = {
      call: async () => ({
        value: { data: [{ model: 'm', supportedReasoningEfforts: [{ reasoningEffort: 'low' }] }] }
      })
    } as unknown as Rpc
    const read = await codexCapabilities(rpc, '0.175.0', ['m'])
    expect('value' in read && read.value.features.interactions).toBe('unsupported')
  })

  it('bietet sie nur ein ausdrücklich qualifizierter Server in der qualifizierten Version an', () => {
    expect(offeredBy({ version: '0.175.0' }, '0.175.0')).toBe(false)
    expect(offeredBy({ version: '0.175.0', interactions: false }, '0.175.0')).toBe(false)
    expect(offeredBy({ version: '0.176.0', interactions: true }, '0.175.0')).toBe(false)
    expect(offeredBy({ version: '0.175.0', interactions: true }, '0.175.0')).toBe(true)
  })

  it.each([
    [false, undefined, 'unsupported'],
    [false, 'interactions', 'unsupported'],
    [true, undefined, 'unconfirmed'],
    [true, 'interactions', 'confirmed'],
    [true, 'connected', 'unsupported'],
    [true, 'missing', 'unsupported']
  ] as const)('angeboten %s, Status %s: %s', (offered, outcome, support) => {
    expect(interactionsSupport(offered, outcome)).toBe(support)
  })
})
