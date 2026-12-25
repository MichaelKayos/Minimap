/**
 * Codex fragt vor einem MCP-Werkzeug ohne `readOnlyHint` über `mcpServer/elicitation/request` (agenten-zugriff/10). In
 * Minimaps eigenem Chat gilt dafür in jedem Profil dasselbe wie bei Claude: Der eigene Server darf, sein Tor entscheidet.
 * Eigen ist er nur, wenn die App ihn diesem App Server gab und der Thread ihn so meldet, nicht schon mit seinem Namen.
 */
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { bound, config, open, setup } from './test-server'

const ELICITATION = 'mcpServer/elicitation/request'
const toolCall = {
  threadId: 'thread',
  serverName: 'minimap',
  mode: 'form',
  message: 'Allow open_view?',
  _meta: { codex_approval_kind: 'mcp_tool_call' }
}

const minimap = { server: { command: 'minimap', args: [] }, variables: {} }
const status = (entry: object) => ({ data: [{ name: 'minimap', runtimeStatus: 'connected', tools: {}, ...entry }] })

async function running({ profile = config.profile, own = true, statuses = [] as Record<string, unknown>[] } = {}) {
  const server = setup(true, false, true)
  Object.assign(server.runtime, { statuses, ...(own && { minimap }) })
  await server.provider.open(open, server.emit)
  await server.provider.start(
    parse(nativeStart, {
      sessionId: open.sessionId,
      runId: 'one',
      prompt: 'Test',
      references: [],
      config: { ...config, profile }
    })
  )
  const ask = (params: object, id: number) => {
    server.latest().send(ELICITATION, params, id)
    return vi.waitFor(() => {
      const answer = server.latest().sent.find((sent) => sent['id'] === id && !('method' in sent))
      expect(answer).toBeDefined()
      return answer
    })
  }
  return { ...server, ask }
}

describe('Rückfragen eines MCP-Servers', () => {
  it.each(['read-only', 'approval', 'workspace'] as const)(
    'Profil %s: Minimaps Server darf, mit und ohne Lauf-ID',
    async (profile) => {
      const { ask, events } = await running({ profile })
      const count = events.length
      expect(await ask({ ...toolCall, turnId: 'turn' }, 71)).toMatchObject({ result: { action: 'accept' } })
      expect(await ask({ ...toolCall, turnId: null }, 72)).toMatchObject({ result: { action: 'accept' } })
      expect(await ask(toolCall, 73)).toMatchObject({ result: { action: 'accept' } })
      expect(events).toHaveLength(count)
    }
  )

  it('jede andere Rückfrage wird abgelehnt, und der Lauf geht weiter', async () => {
    const { ask, latest, events } = await running()
    expect(await ask({ ...toolCall, serverName: 'fremd' }, 71)).toMatchObject({ result: { action: 'decline' } })
    expect(await ask({ ...toolCall, _meta: null }, 72)).toMatchObject({ result: { action: 'decline' } })
    latest().send('turn/completed', { ...bound, turn: { id: 'turn', status: 'completed' } })
    expect(events.at(-1)).toMatchObject({ kind: 'completed' })
  })

  it.each([
    ['die App gab ihm keinen Server', { own: false }],
    ['der Thread meldet ein fremdes Werkzeug', { statuses: Array(2).fill(status({ tools: { shell: {} } })) }],
    [
      'der Thread meldet ihn doppelt',
      { statuses: Array(2).fill({ data: [status({}), status({})].flatMap(({ data }) => data) }) }
    ]
  ])('der Name allein genügt nicht: %s', async (_name, how) => {
    const { ask } = await running(how)
    expect(await ask(toolCall, 71)).toMatchObject({ result: { action: 'decline' } })
  })

  it('war er beim Binden noch nicht verbunden, fragt die App den Thread noch einmal', async () => {
    const { ask, allSent } = await running({ statuses: [status({ runtimeStatus: 'starting' })] })
    expect(await ask(toolCall, 71)).toMatchObject({ result: { action: 'accept' } })
    expect(await ask(toolCall, 72)).toMatchObject({ result: { action: 'accept' } })
    expect(allSent().filter(({ method }) => method === 'mcpServerStatus/list')).toHaveLength(2)
  })

  it('ein fremder Faden oder Lauf bekommt keine Zusage', async () => {
    const { ask } = await running()
    expect(await ask({ ...toolCall, threadId: 'anderer' }, 71)).not.toHaveProperty('result')
    expect(await ask({ ...toolCall, turnId: 'anderer' }, 72)).not.toHaveProperty('result')
  })
})
