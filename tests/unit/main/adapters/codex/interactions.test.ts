// Ticket agent-driven-interactions/41: der Weg von `minimap-interactions` in einen Codex-Thread ohne Prozesse. Das
// `config` nennt nur diesen Server und seine Werkzeuge, der Status zählt nur mit genau ihm, und ein Grant gilt je
// App-Server-Instanz.
import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { codexCapabilities } from '@src/main/adapters/codex/catalogue'
import { codexInteractions, interactionsSupport, offeredBy, serverOutcome } from '@src/main/adapters/codex/interactions'
import { codexThreadConfig as threadConfig } from '@src/shared/cli-calls/codex'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import type { InteractionLaunch, PreparedInteractions } from '@src/main/ports/interaction-launch'
import { INTERACTION_TOOLS, INTERACTIONS_SERVER, interactionsMcpServers } from '@src/shared/interactions/mcp'
import { nativeOpen } from '@src/shared/sessions/native-provider'
import type { NativeReply } from '@src/main/ports/native-agent-provider'

const servers = interactionsMcpServers({ command: 'node', args: ['server.mjs'], env: {} }, '\\\\.\\pipe\\p', 'geheim')
const open = v.parse(nativeOpen, {
  sessionId: '9619764f-f1d9-4cd7-b875-572bc7b69a48',
  accountId: 'one',
  cwd: 'C:/code'
})

/** Ein Rpc, dessen `mcpServerStatus/list` die gegebene Antwort liefert. */
function statusRpc(reply: NativeReply<unknown>) {
  const call = vi.fn(async () => reply)
  return { rpc: { call } as unknown as Pick<Rpc, 'call'>, call }
}
const listed = (tools: string[], name = INTERACTIONS_SERVER, runtimeStatus = 'connected') => ({
  value: { data: [{ name, runtimeStatus, tools: Object.fromEntries(tools.map((tool) => [tool, { name: tool }])) }] }
})

describe('config des Threads', () => {
  it('nennt nur minimap-interactions mit genau seinen Werkzeugen, jedes ohne Rückfrage in Codex', () => {
    const config = threadConfig(servers, open.cwd)
    expect(config).toEqual({
      mcp_servers: {
        [INTERACTIONS_SERVER]: {
          command: 'node',
          args: ['server.mjs'],
          env: expect.objectContaining({ MINIMAP_INTERACTIONS_TOKEN: 'geheim' }),
          cwd: open.cwd,
          default_tools_approval_mode: 'approve',
          tools: Object.fromEntries(INTERACTION_TOOLS.map((tool) => [tool, { approval_mode: 'approve' }]))
        }
      }
    })
  })

  it('ohne Eintrag des Servers kein config', () => {
    expect(threadConfig({}, open.cwd)).toBeUndefined()
  })
})

describe('Status des Servers im Thread', () => {
  it('fragt mit Thread und Servername, ohne die Verbindung bei Zeitablauf zu schließen', async () => {
    const { rpc, call } = statusRpc(listed(['create_interaction']))
    expect(await serverOutcome(rpc, 't1')).toBe('connected')
    expect(call).toHaveBeenCalledWith(
      'mcpServerStatus/list',
      { threadId: 't1', serverName: INTERACTIONS_SERVER, detail: 'toolsAndAuthOnly' },
      true
    )
  })

  it.each([
    ['ohne Eintrag', { value: { data: [] } }, 'missing'],
    ['nur ein fremder Server', listed(['create_interaction'], 'fremd'), 'missing'],
    ['ein fremdes Werkzeug unter dem Namen', listed(['create_interaction', 'shell']), 'missing'],
    ['ohne Werkzeuge', listed([]), 'missing'],
    ['nicht verbunden', listed(['create_interaction'], INTERACTIONS_SERVER, 'starting'), 'missing'],
    ['eine Abweisung', { reason: 'failed' }, 'refused'],
    ['eine unlesbare Antwort', { value: { servers: [] } }, 'refused']
  ] as const)('%s: %s', async (_name, reply, outcome) => {
    expect(await serverOutcome(statusRpc(reply).rpc, 't1')).toBe(outcome)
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
    [false, 'connected', 'unsupported'],
    [true, undefined, 'unconfirmed'],
    [true, 'connected', 'confirmed'],
    [true, 'missing', 'unsupported'],
    [true, 'refused', 'unsupported']
  ] as const)('angeboten %s, Status %s: %s', (offered, outcome, support) => {
    expect(interactionsSupport(offered, outcome)).toBe(support)
  })
})

describe('Grant je App-Server-Instanz', () => {
  function launched() {
    const released: string[] = []
    const reported: string[] = []
    let runs = 0
    const prepare = vi.fn(async (): Promise<PreparedInteractions> => {
      const run = `lauf-${++runs}`
      return {
        servers,
        release: async () => void released.push(run),
        report: (outcome) => void reported.push(`${run}:${outcome}`)
      }
    })
    return { launch: { prepare } satisfies InteractionLaunch, prepare, released, reported }
  }

  it('bereitet als codex vor, meldet den Status und entzieht beim nächsten Start und am Ende', async () => {
    const { launch, prepare, released, reported } = launched()
    const tools = codexInteractions(launch, open.cwd, open.sessionId)
    expect(await tools.config(true)).toHaveProperty(['mcp_servers', INTERACTIONS_SERVER])
    expect(prepare).toHaveBeenCalledWith(
      expect.objectContaining({ cwd: open.cwd, sessionId: open.sessionId, principal: 'codex' })
    )
    expect(tools.support(true)).toBe('unconfirmed')
    await tools.confirm(statusRpc(listed(['get_state'])).rpc, 't1')
    expect(reported).toEqual(['lauf-1:connected'])
    expect(tools.support(true)).toBe('confirmed')

    await tools.config(true)
    expect(released).toEqual(['lauf-1'])
    expect(tools.support(true)).toBe('unconfirmed')
    await tools.confirm(statusRpc({ value: { data: [] } }).rpc, 't1')
    expect(reported).toEqual(['lauf-1:connected', 'lauf-2:missing'])
    expect(tools.support(true)).toBe('unsupported')

    await tools.release()
    await tools.release()
    expect(released).toEqual(['lauf-1', 'lauf-2'])
  })

  it('endet die Unterhaltung während der Vorbereitung, wird der neue Grant sofort entzogen', async () => {
    const { launch, prepare, released } = launched()
    let finish!: () => void
    const gate = new Promise<void>((done) => (finish = done))
    const real = prepare.getMockImplementation()!
    prepare.mockImplementationOnce(async () => {
      await gate
      return real()
    })
    const tools = codexInteractions(launch, open.cwd, open.sessionId)
    const pending = tools.config(true)
    await vi.waitFor(() => expect(prepare).toHaveBeenCalled())
    await tools.release()
    finish()
    expect(await pending).toBeUndefined()
    expect(released).toEqual(['lauf-1'])
    expect(tools.support(true)).toBe('unconfirmed')
  })

  it('nicht angeboten oder ohne Vorbereitung: kein Grant, kein config, keine Statusfrage', async () => {
    const { launch, prepare } = launched()
    const offeredNot = codexInteractions(launch, open.cwd, open.sessionId)
    expect(await offeredNot.config(false)).toBeUndefined()
    expect(prepare).not.toHaveBeenCalled()
    const status = statusRpc(listed(['get_state']))
    await offeredNot.confirm(status.rpc, 't1')
    expect(status.call).not.toHaveBeenCalled()
    expect(offeredNot.support(false)).toBe('unsupported')

    const without = codexInteractions(undefined, open.cwd, open.sessionId)
    expect(await without.config(true)).toBeUndefined()
    expect(without.support(true)).toBe('unsupported')
  })
})
