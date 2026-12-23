/**
 * Zwei Server im selben Turn von Claude nativ: `minimap` der Agenten-API (agenten-zugriff/11, über `--mcp-config`) und
 * `minimap-interactions` (agent-driven-interactions, über `mcp_set_servers` auf stdin). Das init gilt nur, wenn jeder
 * Server dem Turn gegeben war und keiner doppelt steht.
 */
import * as v from 'valibot'
import { expect, it, vi } from 'vitest'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { INTERACTIONS_SERVER } from '@src/shared/interactions/mcp'
import { nativeSessionId } from '@src/shared/sessions/native-values'

const session_id = v.parse(nativeSessionId, '88f7d8ac-a8ab-4455-a44c-e763aa8213e5')
const init = {
  type: 'system',
  subtype: 'init',
  session_id,
  tools: ['Read', 'Grep', 'Glob', 'AskUserQuestion'],
  apiKeySource: 'none',
  mcp_servers: []
}
const line = (data: unknown) => JSON.stringify(data) + '\n'

it('nimmt minimap und minimap-interactions im selben init, jeden mit seinen Werkzeugen, und keinen doppelt', () => {
  const interactionTool = `mcp__${INTERACTIONS_SERVER}__get_capabilities`
  const both = {
    ...init,
    tools: [...init.tools, 'mcp__minimap__view_show', interactionTool],
    mcp_servers: [
      { name: 'minimap', status: 'connected' },
      { name: INTERACTIONS_SERVER, status: 'connected' }
    ]
  }
  function start(hooks: { agentApi: boolean; interactions: boolean }) {
    const initialized = vi.fn()
    const serverMissing = vi.fn()
    const servers = vi.fn()
    const output = readOutput(session_id, vi.fn(), vi.fn(), {
      profile: 'read-only',
      ...hooks,
      serverMissing,
      servers,
      initialized,
      control: vi.fn(),
      activity: vi.fn()
    })
    return { output, initialized, serverMissing, servers }
  }
  const run = start({ agentApi: true, interactions: true })
  run.output.read(line(both))
  expect(run.initialized).toHaveBeenCalledOnce()
  expect(run.serverMissing).not.toHaveBeenCalled()
  expect(run.servers).toHaveBeenCalledWith('connected')
  // Nur Interaktionen: minimap steht im init, ohne dass der Turn ihn bekam.
  const onlyInteractions = start({ agentApi: false, interactions: true })
  onlyInteractions.output.read(line(both))
  expect(onlyInteractions.initialized).not.toHaveBeenCalled()
  // Nur die Agenten-API: das Werkzeug der Interaktionen ohne seinen Server bleibt verboten.
  const onlyApi = start({ agentApi: true, interactions: false })
  onlyApi.output.read(line(both))
  expect(onlyApi.initialized).not.toHaveBeenCalled()
  const doubled = start({ agentApi: true, interactions: true })
  doubled.output.read(line({ ...both, mcp_servers: [...both.mcp_servers, { name: INTERACTIONS_SERVER }] }))
  expect(doubled.initialized).not.toHaveBeenCalled()
})
