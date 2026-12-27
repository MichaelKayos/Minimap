/**
 * Den Aufrufer erkennen (agenten-zugriff/15): Token je Session, Client-Token, Vorrang, das Token des Rechners allein
 * und dass weder Token noch Hash in Aufrufer, Liste, Ereignissen oder Überwachung erscheinen.
 */
import { describe, expect, it } from 'vitest'
import {
  callerOfTokens,
  createAccessRegister,
  createCallerOf,
  createClientTokens,
  createSessionTokens,
  environmentOfRun,
  minimapAgentCaller,
  sessionVariables
} from '@src/main/agent-api'
import { createMcpMonitor } from '@src/main/mcp-endpoint/monitor'
import type { McpToolCall } from '@src/main/ports/mcp-endpoint'
import {
  AGENT_TOKEN_VARIABLE,
  CLIENT_ENTRY_HEADERS,
  SESSION_AGENT_ID,
  SESSION_TOKEN_PATTERN,
  shortToken
} from '@src/shared/agent-api/caller-tokens'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { MCP_TOKEN_PATTERN } from '@src/shared/mcp/endpoint'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { recordingEvents } from '@tests/fakes/event-sink'
import { sid } from '@tests/fakes/session-id'

const U = absolutePath('/u')
const V = absolutePath('/v')
const MACHINE = 'mm_' + 'M'.repeat(43)

function parts(open: readonly AbsolutePath[] = [U, V]) {
  const events = recordingEvents('t')
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose() {} }),
    events,
    platform: 'posix',
    preGranted: () => ({})
  })
  const file = memoryClientTokenFile()
  let ids = 0
  const sessions = createSessionTokens()
  const clients = createClientTokens({
    file,
    endAllOf: (holder) => access.endAllOf(holder),
    now: () => 5_000,
    newClientId: () => `client-${++ids}`
  })
  const variables = sessionVariables(sessions, (cwd) =>
    environmentOfRun(cwd, { environments: open, rootsOf: () => [] }, 'posix')
  )
  return { events, access, file, sessions, clients, variables, callerOf: createCallerOf({ sessions, clients }) }
}

const call = (headers: Partial<Pick<McpToolCall, 'agentToken' | 'clientToken'>>): McpToolCall => ({
  tool: 'view_show',
  arguments: {},
  client: { session: 's-1', server: 'extensions', name: 'codex', version: '1' },
  folder: undefined,
  ...headers
})

const tokenOf = (issued: ReturnType<ReturnType<typeof parts>['variables']>): string =>
  issued?.variables[AGENT_TOKEN_VARIABLE] ?? ''

describe('Token je Session', () => {
  it('gilt als minimap-agent mit Agent, Session und Umgebung des Starts', () => {
    const { variables, callerOf } = parts()
    const issued = variables({ cwd: '/u/src', sessionId: sid('s1') })
    expect(tokenOf(issued)).toMatch(SESSION_TOKEN_PATTERN)
    expect(callerOf(call({ agentToken: tokenOf(issued) }))).toEqual({
      kind: 'minimap-agent',
      agentId: SESSION_AGENT_ID,
      sessionId: 's1',
      environment: U
    })
  })

  it('nimmt die innerste offene Umgebung; außerhalb jeder gibt es kein Token', () => {
    const { variables, callerOf } = parts([U, absolutePath('/u/inner')])
    expect(callerOf(call({ agentToken: tokenOf(variables({ cwd: '/u/inner/x' })) }))).toMatchObject({
      environment: '/u/inner'
    })
    expect(variables({ cwd: '/anders' })).toBeUndefined()
  })

  it('endet die Session, ist das Token ungültig (access-revoked); ein unbekanntes bleibt no-caller', () => {
    const { variables, callerOf } = parts()
    const issued = variables({ cwd: '/u', sessionId: sid('s1') })
    issued?.end()
    expect(callerOf(call({ agentToken: tokenOf(issued) }))).toEqual({ reason: 'access-revoked' })
    expect(callerOf(call({ agentToken: 'mma_' + 'Z'.repeat(43) }))).toEqual({ reason: 'no-caller' })
  })

  it('wechselt die Session (neues Token für dieselbe Session), gilt das alte nicht mehr', () => {
    const { variables, callerOf } = parts()
    const first = variables({ cwd: '/u', sessionId: sid('s1') })
    const second = variables({ cwd: '/u', sessionId: sid('s1') })
    expect(callerOf(call({ agentToken: tokenOf(first) }))).toEqual({ reason: 'access-revoked' })
    expect(callerOf(call({ agentToken: tokenOf(second) }))).toMatchObject({ kind: 'minimap-agent' })
    first?.end()
    expect(callerOf(call({ agentToken: tokenOf(second) }))).toMatchObject({ kind: 'minimap-agent' })
  })

  it('ein Zugriff des Agenten gilt in zwei Sessions und endet mit dem Widerruf in beiden', () => {
    const { variables, callerOf, access } = parts()
    const one = callerOf(call({ agentToken: tokenOf(variables({ cwd: '/u', sessionId: sid('a') })) }))
    const two = callerOf(call({ agentToken: tokenOf(variables({ cwd: '/u', sessionId: sid('b') })) }))
    if ('reason' in one || 'reason' in two) throw new Error('kein Aufrufer')
    access.grant({ kind: 'agent', agentId: SESSION_AGENT_ID }, U, 'see')
    const ask = (caller: typeof one) => access.check({ caller, required: 'see', environment: U, pageIncluded: true })
    expect([ask(one), ask(two)]).toEqual([
      { ok: true, level: 'see' },
      { ok: true, level: 'see' }
    ])
    access.revoke({ kind: 'agent', agentId: SESSION_AGENT_ID }, U)
    expect(ask(one)).toMatchObject({ reason: 'access-revoked' })
    expect(ask(two)).toMatchObject({ reason: 'access-revoked' })
  })

  it('das Mini-Brain ruft ohne Session mit demselben Halter wie seine Sessions', () => {
    const { variables, callerOf } = parts()
    const inSession = callerOf(call({ agentToken: tokenOf(variables({ cwd: '/u' })) }))
    expect(minimapAgentCaller(SESSION_AGENT_ID, U)).toEqual({
      kind: 'minimap-agent',
      agentId: SESSION_AGENT_ID,
      environment: U
    })
    expect(inSession).toEqual(minimapAgentCaller(SESSION_AGENT_ID, U))
  })
})

describe('Client-Token und Vorrang', () => {
  it('ein angelegtes Client-Token gilt als external mit Kennung, Weg und Umgebung des Tokens', async () => {
    const { clients, callerOf } = parts()
    await clients.load()
    const created = await clients.create('Codex', V)
    if ('reason' in created) throw new Error(created.reason)
    expect(callerOf(call({ clientToken: created.token }))).toEqual({
      kind: 'external',
      client: 'client-1',
      connection: 'mcp:s-1',
      environment: V
    })
  })

  it('CLI und MCP ergeben mit demselben Token denselben Aufrufer, nur der Weg heißt anders', () => {
    const { variables, sessions, clients, callerOf } = parts()
    const token = tokenOf(variables({ cwd: '/u', sessionId: sid('s1') }))
    expect(callerOfTokens({ sessions, clients }, { agentToken: token }, 'cli')).toEqual(
      callerOf(call({ agentToken: token }))
    )
  })

  it('das Token des Rechners allein, keines, leer oder unerweitert ergibt keinen Aufrufer', async () => {
    const { clients, callerOf } = parts()
    await clients.load()
    for (const headers of [
      {},
      { clientToken: MACHINE },
      { agentToken: MACHINE },
      { agentToken: '', clientToken: '' },
      { agentToken: '${MINIMAP_AGENT_TOKEN}', clientToken: '${MINIMAP_CLIENT_TOKEN}' }
    ])
      expect(callerOf(call(headers))).toEqual({ reason: 'no-caller' })
  })

  it('ein ungültiges Token je Session entscheidet allein, auch neben einem gültigen Client-Token', async () => {
    const { clients, callerOf } = parts()
    await clients.load()
    const created = await clients.create('Codex', U)
    if ('reason' in created) throw new Error(created.reason)
    expect(callerOf(call({ agentToken: 'mma_' + 'x'.repeat(43), clientToken: created.token }))).toEqual({
      reason: 'no-caller'
    })
    expect(callerOf(call({ agentToken: '${MINIMAP_AGENT_TOKEN}', clientToken: created.token }))).toMatchObject({
      kind: 'external'
    })
  })

  it('kein Token passt auf das Muster eines anderen', () => {
    const { variables } = parts()
    const token = tokenOf(variables({ cwd: '/u' }))
    expect(MCP_TOKEN_PATTERN.test(token)).toBe(false)
  })

  it('der Eintrag für einen fremden Client trägt nur Variablen', () => {
    expect(CLIENT_ENTRY_HEADERS).toEqual({
      Authorization: 'Bearer ${MINIMAP_MCP_TOKEN}',
      'X-Minimap-Client': '${MINIMAP_CLIENT_TOKEN}'
    })
  })
})

describe('Kein Token in den Ausgaben', () => {
  it('weder Token noch Hash in Aufrufer, Liste, Ereignissen, Überwachung und Gründen', async () => {
    const { clients, callerOf, variables, events, file } = parts()
    await clients.load()
    const created = await clients.create('Codex', U)
    if ('reason' in created) throw new Error(created.reason)
    const hash = JSON.stringify(JSON.parse(file.written() ?? '[]')).match(/[0-9a-f]{64}/)?.[0]
    const agentToken = tokenOf(variables({ cwd: '/u', sessionId: sid('s1') }))
    const monitor = createMcpMonitor()
    const observed = monitor.observe('extensions', {
      name: 'x',
      version: '1',
      tools: () => [],
      call: async () => ({ isError: true, structured: { reason: 'no-caller' }, text: 'no-caller' })
    })
    const outputs: unknown[] = [
      callerOf(call({ agentToken })),
      callerOf(call({ clientToken: created.token })),
      callerOf(call({ clientToken: created.token + 'x' })),
      clients.list(),
      created.entry,
      await observed.call(call({ agentToken, clientToken: created.token })),
      monitor.activity('extensions'),
      monitor.clients()
    ]
    await clients.revoke(created.entry.clientId)
    outputs.push(events.events, await clients.revoke(created.entry.clientId))
    const text = JSON.stringify(outputs)
    for (const secret of [agentToken, created.token, agentToken.slice(4), created.token.slice(4)])
      expect(text).not.toContain(secret)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(text).not.toContain(hash)
    expect(created.entry.hint).toBe(shortToken(created.token))
    expect(created.entry.hint.length).toBeLessThan(12)
  })
})
