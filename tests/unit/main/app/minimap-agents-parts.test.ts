/**
 * Die Agenten im Zusammenbau: der echte Turn von Claude Code über einer simulierten CLI, die echten Tokens je Session
 * und die Ereignisse des Katalogs. Der Gedanke bekommt den Server `minimap` und ein Token für genau diesen Agenten.
 * Das Mini-Brain liest über das echte Tor mit Register, Handlern und Ansicht je Fenster (agenten-zugriff/22).
 */
import { describe, expect, it, vi } from 'vitest'
import { claudeTurns } from '@src/main/adapters/claude-provider/turns'
import {
  agentApiHandlers,
  callerOfTokens,
  createAccessRegister,
  createAgentApiGate,
  createSessionTokens,
  minimapAgentCaller,
  sessionVariables
} from '@src/main/agent-api'
import { agentApiHostParts } from '@src/main/app/agent-api-host-parts'
import { composeMinimapAgents, journalNames } from '@src/main/app/minimap-agents-parts'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import type { AppFiles } from '@src/main/host'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { AgentChatReply } from '@src/main/ports/agent-chats'
import { localEvents } from '@src/main/page/local-events'
import { createSessionOwnership } from '@src/main/providers'
import type { AccountHold } from '@src/main/ports/unattended-account'
import * as v from 'valibot'
import { agentIdSchema, type Caller } from '@src/shared/agent-api/caller'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import type { SessionServerCommand } from '@src/shared/agent-api/session-server'
import { SHIPPED_AGENT_ID } from '@src/shared/agent-profiles/shipped-agent'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { messages } from '@src/shared/i18n/current'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { noProposals } from '@tests/fakes/autopilot-proposals'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { noEcsModel } from '@tests/fakes/ecs-model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { memoryTokenFile } from '@tests/fakes/mcp-endpoint'
import { fakeViewWindows, noShow } from '@tests/fakes/views'
import { fakeWindowCapture } from '@tests/fakes/window-capture'

const root = absolutePath('/projects/demo')
const agentId = v.parse(agentIdSchema, SHIPPED_AGENT_ID)
const message = '0b6f3d2e-8a41-4c5d-9e7f-1a2b3c4d5e6f'

/** Das echte Tor über einem Fenster der Umgebung; `ask` ruft es wie der Aufrufer eines Tokens oder des Mini-Brains. */
function door() {
  const windows = fakeViewWindows()
  const { capture } = fakeWindowCapture({ 1: { width: 20, height: 10, scale: 1 } })
  const access = createAccessRegister({
    now: () => 1_000,
    timer: () => ({ dispose: () => undefined }),
    events: recordingEvents(),
    platform: 'posix',
    preGranted: () => ({})
  })
  const gate = createAgentApiGate({
    operations: KERNEL_OPERATIONS,
    handlers: agentApiHandlers({
      ...noShow,
      ...{ views: windows.views, capture, ecsModel: noEcsModel, autopilots: noProposals }
    }),
    access
  })
  const answer = vi.spyOn(gate, 'answer')
  const show = (included = true) =>
    windows.views.changed(windows.open(1, root, { focused: true }), {
      subject: { kind: 'file', entry: 'src/a.ts', line: 3 },
      included
    })
  return { access, gate, answer, show }
}

const appFilesOf = (packaged: boolean) =>
  ({ info: () => ({ packaged }), file: (...path: string[]) => ['/daten', ...path].join('/') }) as unknown as AppFiles

const fakeServer: SessionServerCommand = { command: '/opt/minimap', args: ['--minimap-mcp-server=minimap'] }

/** `server`: der Befehl, den der Zusammenbau dem Gedanken gibt; ohne ist der Schalter der Agenten-API aus. */
function setup({
  server = fakeServer,
  allowed = true,
  held = Promise.resolve()
}: { server?: SessionServerCommand | false; allowed?: boolean; held?: Promise<void> } = {}) {
  const tokens = createSessionTokens()
  const { gate, ...api } = door()
  const presented: string[] = []
  const seen: { args: readonly string[]; stdin: string; agent: unknown }[] = []
  const run: NonNullable<ClaudeProcess['printClaude']> = async (args, options, stdout) => {
    const write = (value: object) => stdout(JSON.stringify(value) + '\n')
    if (args.includes('auth')) {
      write({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' })
      return { exitCode: 0, stderr: '' }
    }
    const session_id = args[args.indexOf('--session-id') + 1]!
    const token = options.env?.['MINIMAP_AGENT_TOKEN']
    seen.push({ args, stdin: options.stdin, agent: token && tokens.recognize(token) })
    if (token) presented.push(token)
    const stopped = new Promise<'stopped'>((resolve) =>
      options.signal.addEventListener('abort', () => resolve('stopped'), { once: true })
    )
    if ((await Promise.race([held, stopped])) === 'stopped') return { reason: 'canceled' }
    write({ type: 'system', subtype: 'init', session_id })
    write({ type: 'result', is_error: false, session_id, structured_output: { kind: 'reply', body: 'Das Board.' } })
    return { exitCode: 0, stderr: '' }
  }
  const turns = claudeTurns(cliCallsOver(run), { available: async () => true, permissions: async () => ({}) })
  const contributions = createPluginContributions({ error: vi.fn() })
  const replies: AgentChatReply[] = []
  const open = [{ chat: 'c1', id: message, text: 'Was sehe ich?' }]
  contributions.add('inbox', {
    agentChats: {
      rootOf: async () => root,
      open: async () => open,
      async reply(_root, _agentId, reply) {
        replies.push(reply)
        return { ok: true }
      },
      halt: async () => undefined,
      paused: async () => () => false,
      follow: () => ({ dispose: () => undefined })
    }
  })
  const events = localEvents(vi.fn())
  const agents = composeMinimapAgents({
    files: memoryFiles({}),
    log: { error: vi.fn() },
    key: memoryTokenFile(),
    prompts: { filled: catalogueTexts('de') },
    contributions,
    events,
    server: () => server || undefined,
    tokenOfAgent: (agentId) => sessionVariables(tokens, () => root, agentId),
    accounts: {
      of: () => 'claude' as never,
      hold: async (): Promise<AccountHold | undefined> => undefined
    },
    agentOf: () => ({ turns, authStatus: async () => 'signed-in' }),
    policy: { turns: (given) => given, allows: () => allowed, accountStop: () => undefined },
    ownership: createSessionOwnership(),
    gate
  })
  return { agents, contributions, events, replies, seen, tokens, open, presented, gate, ...api }
}

describe('Minimap-Agenten im Zusammenbau', () => {
  it('denkt mit Claude Code: nur lesend, mit dem Server `minimap` und einem Token des Agenten für die Dauer des Turns', async () => {
    const { contributions, replies, seen, tokens } = setup()
    const opened = contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    expect(replies[0]).toMatchObject({ chat: 'c1', message, text: 'Das Board.' })
    const [turn, ...more] = seen
    expect(more).toEqual([])
    expect(turn!.agent).toMatchObject({ agentId: SHIPPED_AGENT_ID, environment: root })
    const config = turn!.args[turn!.args.indexOf('--mcp-config') + 1]!
    expect(Object.keys((JSON.parse(config) as { mcpServers: object }).mcpServers)).toEqual(['minimap'])
    expect(turn!.args[turn!.args.indexOf('--allowedTools') + 1]).toBe('mcp__minimap__*')
    expect(JSON.stringify(turn!.args)).not.toContain('mma_')
    expect(turn!.stdin).toContain('Was sehe ich?')
    const [own] = await contributions.ownSessions()
    expect(own).toBe(turn!.args[turn!.args.indexOf('--session-id') + 1])
    expect(contributions.runningWork()).toEqual([])
    opened.dispose()
    tokens.dispose()
  })

  it.each([true, false])(
    'denkt mit dem Befehl, den die App selbst zusammenbaut (REL-3), ausgeliefert: %s',
    async (packaged) => {
      const server = agentApiHostParts('linux', '/app/out/main/index.js').agentApiServer!(appFilesOf(packaged))
      const { contributions, replies, seen } = setup({ server })
      contributions.environmentOpened(root)
      await vi.waitFor(() => expect(replies).toHaveLength(1))
      expect(replies[0]!.text).toBe('Das Board.')
      const { args } = seen[0]!
      expect(JSON.parse(args[args.indexOf('--mcp-config') + 1]!)).toMatchObject({
        mcpServers: { minimap: { command: process.execPath, args: server.args } }
      })
    }
  )

  it('beendet mit „Stoppen“ nur den Prozess dieses Gedankens; der andere Chat bekommt seine Antwort (REL-4)', async () => {
    let release = (): void => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    const { agents, contributions, open, replies, seen } = setup({ held })
    open.push({ chat: 'c2', id: 'zwei', text: 'Und hier?' })
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(seen).toHaveLength(2))
    expect(agents.stop(root, { agent: SHIPPED_AGENT_ID, chat: 'c1', message })).toBe(true)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    const { replies: texts, faults } = messages().agentMessages.shipped
    expect(replies[0]).toMatchObject({ chat: 'c1', message, text: texts.thoughtFailed(faults.canceled) })
    release()
    await vi.waitFor(() => expect(replies).toHaveLength(2))
    expect(replies[1]).toMatchObject({ chat: 'c2', text: 'Das Board.' })
  })

  it('denkt ohne Server und Token, wenn der Schalter der Agenten-API aus ist', async () => {
    const { contributions, replies, seen } = setup({ server: false })
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    expect(seen[0]!.agent).toBeUndefined()
    expect(seen[0]!.args).not.toContain('--mcp-config')
  })

  it('ruft kein Modell, wenn die Regeln der Umgebung keinen Turn erlauben', async () => {
    const { agents, contributions, replies, seen } = setup({ allowed: false })
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    expect(seen).toEqual([])
    expect(await agents.overview(root)).toMatchObject([{ id: SHIPPED_AGENT_ID, name: 'Minimap', brain: false }])
  })

  it('hört auf Nachrichten des Menschen, nicht auf seine eigenen Antworten', async () => {
    const { contributions, events, open, replies } = setup({ allowed: false })
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    open.push({ chat: 'c1', id: 'zwei', text: 'Und jetzt?' })
    const received = (from: string, number: number) =>
      events.deliver({
        name: 'inbox.message-received',
        id: eventIdOf('b', number),
        at: 0,
        payload: { environment: root, message, from }
      })
    received('agent', 1)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(replies).toHaveLength(1)
    received('human', 2)
    await vi.waitFor(() => expect(replies).toHaveLength(2))
  })
})

describe('Das Mini-Brain am Tor der Agenten-API (agenten-zugriff/22)', () => {
  const text = 'Was ich gerade sehe:\nDatei · src/a.ts\nZeile 3'

  it('liest die Ansicht als `minimap-agent` mit der Kennung des Agenten, ohne Session', async () => {
    const { contributions, replies, answer, show } = setup({ allowed: false })
    show()
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    expect(replies[0]!.text).toBe(messages().agentMessages.shipped.replies.viewAndOffer(text))
    expect(answer).toHaveBeenCalledExactlyOnceWith({
      operation: 'view.show',
      caller: { kind: 'minimap-agent', agentId: SHIPPED_AGENT_ID, environment: root },
      input: {}
    })
  })

  it('gibt dem Gedanken die gelesene Ansicht mit', async () => {
    const { contributions, replies, seen, show } = setup()
    show()
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    expect(seen[0]!.stdin).toContain('src/a.ts')
  })

  it('bekommt keine Ansicht, wenn „Seite mitsenden“ im Fenster aus ist', async () => {
    const { contributions, replies, answer, show } = setup({ allowed: false })
    show(false)
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(replies).toHaveLength(1))
    expect(replies[0]!.text).toBe(messages().agentMessages.shipped.replies.offer)
    await expect(answer.mock.results[0]!.value).resolves.toEqual({ reason: 'no-access' })
  })

  it('teilt eine Freigabe mit zwei Sessions des Agenten; der Widerruf endet sie überall', async () => {
    let release = (): void => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    const { access, contributions, gate, open, presented, replies, show, tokens } = setup({ held })
    show()
    open.push({ chat: 'c2', id: 'zwei', text: 'Und hier?' })
    contributions.environmentOpened(root)
    await vi.waitFor(() => expect(presented).toHaveLength(2))
    const sessions = presented.map((agentToken) =>
      callerOfTokens({ sessions: tokens, clients: { recognize: () => undefined } }, { agentToken }, 'cli')
    )
    expect(new Set(sessions.map((caller) => 'sessionId' in caller && caller.sessionId)).size).toBe(2)
    const callers = [minimapAgentCaller(agentId, root), ...sessions]
    const look = (caller: (typeof sessions)[number] | Caller) =>
      gate.answer({ operation: 'view.capture', caller, input: {} })
    const holder = { kind: 'agent', agentId } as const

    access.grant(holder, root, 'see')
    for (const caller of callers) await expect(look(caller)).resolves.toMatchObject({ ok: true })
    access.revoke(holder, root)
    for (const caller of callers) await expect(look(caller)).resolves.toEqual({ reason: 'access-revoked' })

    release()
    await vi.waitFor(() => expect(replies).toHaveLength(2))
  })
})

describe('Namen der Journale', () => {
  it('hängen am Geheimnis des Rechners, am Ordner und am Agenten', async () => {
    const key = memoryTokenFile()
    const name = await journalNames(key)(root, 'assistant')
    expect(name).toMatch(/^[0-9a-f]{32}$/)
    expect(await journalNames(key)(root, 'assistant')).toBe(name)
    expect(await journalNames(key)(root, 'helper')).not.toBe(name)
    expect(await journalNames(memoryTokenFile())(root, 'assistant')).not.toBe(name)
  })

  it('gibt es nicht, wenn sich das Geheimnis nicht speichern lässt', async () => {
    const key = memoryTokenFile()
    key.failWrites = true
    expect(await journalNames(key)(root, 'assistant')).toBeUndefined()
  })
})
