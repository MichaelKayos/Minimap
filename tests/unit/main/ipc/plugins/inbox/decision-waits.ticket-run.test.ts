// Q96 (Nutzerentscheidung vom 21.12.2026, „wie beim Studio“): Auch ein Ticketlauf des Autopiloten mit `claude --bg`
// bekommt den Server `minimap-interactions` über eine eigene Datei für `--mcp-config` mit eigenem Token, wenn die
// Interaktionen für die Umgebung an sind. Terminal-Sessions bleiben ohne Einschränkungen; der Server kommt nur hinzu.
// Über den echten Startweg mit Ersatz-CLI, echtem Gateway und echter Anmeldung: Wartet der Agent auf seine
// Entscheidungsseite, meldet die Inbox den Lauf unter seiner Session an (Q94).
import { basename } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotDecisions, type AutopilotQuestionSessions } from '@src/main/agent-inbox'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import { createBookController, createInteractionGateway, createInteractionLaunch } from '@src/main/interaction-mcp'
import { autopilotDecisionWaits } from '@src/main/ipc/plugins/inbox/decision-waits'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { newSessionArguments } from '@src/shared/claude/claude-cli'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import {
  INTERACTIONS_SERVER,
  INTERACTIONS_SKILL_VARIABLE,
  INTERACTIONS_TOKEN_VARIABLE
} from '@src/shared/interactions/mcp'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { sid } from '@tests/fakes/session-id'
import {
  environment,
  launchOf,
  started,
  startDependencies,
  TICKET,
  useStartWorld,
  worktree
} from '@tests/unit/main/autopilot/start-ticket-world'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

useStartWorld()

const SESSION = sid('volle-id')
const configSchema = v.object({
  mcpServers: v.record(v.string(), v.object({ env: v.record(v.string(), v.string()) }))
})

/** Der Server mit Gateway auf einem Buch; `on`: Interaktionen für die Umgebung an. */
function interactionsWorld(on = { value: true }) {
  let ids = 0
  let tokens = 0
  const controller = createBookController({
    now: () => Date.now(),
    newId: () => interactionIdFrom(`i${++ids}`)!,
    newEventId: () => eventIdFrom(`e${++ids}`)!
  })
  const gateway = createInteractionGateway({
    now: () => Date.now(),
    token: () => `token-${++tokens}`,
    platform: process.platform === 'win32' ? 'win32' : 'posix',
    canonical: async (path) => path,
    controller,
    enabled: () => on.value
  })
  const host = fakeLocalToolHost({ command: 'minimap', args: ['--minimap-mcp-server=interactions'], env: {} })
  const launch = createInteractionLaunch({
    environmentOf: () => environment,
    enabled: () => on.value,
    // Auch mit eingeschaltetem Skill: Terminal-Sessions bekommen keine Texte dazu.
    skill: () => true,
    host,
    gateway,
    principal: 'claude',
    sessionFiles: interactionProfileOf(memoryAppData().appData).sessions,
    log: { error: vi.fn() }
  })
  /** Der Inhalt der Datei hinter `--mcp-config=<Pfad>`. */
  const fileOf = (path: string) => {
    const text = host.configs.get(basename(path, '.json'))
    return text === undefined ? undefined : v.parse(configSchema, JSON.parse(text))
  }
  return { controller, gateway, host, launch, fileOf }
}

/** Die Anmeldung wie in der Inbox: Koordinator mit echtem Speicher, Läufe aus dem Verlauf des Autopiloten. */
function decisionWorld() {
  const store = createAutopilotDecisionStore(memoryAppData().appData, { error: vi.fn() }, 'posix')
  const sessions: AutopilotQuestionSessions = {
    lease: async (_id, work) => work(),
    inspect: vi.fn(async () => ({ state: 'busy' as const })),
    stop: vi.fn(async () => true),
    resume: vi.fn(async () => true)
  }
  const coordinator = createAutopilotDecisions({ runs: store, sessions, decisions: () => undefined, body: () => '' })
  const observe = autopilotDecisionWaits({
    coordinator,
    runsOf: () => [{ ticket: TICKET, start: 500, result: 'running', sessionId: SESSION, worktree }],
    log: { error: vi.fn() }
  })
  return { store, observe }
}

async function startedTicket(world: ReturnType<typeof interactionsWorld>) {
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(runClaude)
  const result = await startTicketUnattended(
    { ...deps, interactionsTool: world.launch.sessions },
    environment,
    TICKET,
    {}
  )
  return { result, launch: launchOf(runClaude) }
}

const configOf = (args: readonly string[]) =>
  args.find((arg) => arg.startsWith('--mcp-config='))?.slice('--mcp-config='.length)

const tokenIn = (file: v.InferOutput<typeof configSchema> | undefined) =>
  file?.mcpServers[INTERACTIONS_SERVER]?.env[INTERACTIONS_TOKEN_VARIABLE]

describe('Argumente eines Terminal-Starts mit dem Server (Q96)', () => {
  it('genau eine Datei mehr, sonst dieselben Argumente wie ohne, auch neben dem Arbeitsstand-Zugang', () => {
    const start = {
      folder: '',
      model: 'opus',
      permissionMode: 'auto' as const,
      workContextConfig: '/d/wc.json',
      prompt: 'Los jetzt'
    }
    const plain = newSessionArguments(start)
    const added = newSessionArguments({ ...start, interactionsConfig: '/d/session-1.json' })
    expect(added.filter((arg) => arg !== '--mcp-config=/d/session-1.json')).toEqual(plain)
    expect(added).toHaveLength(plain.length + 1)
    // Neben Studio und Erweiterung (eigener Server, `--strict-mcp-config`) kommt er nicht dazu.
    expect(
      newSessionArguments({
        folder: '',
        toolConfigs: [{ server: 'studio', config: '/d/s.json', allowedTools: ['mcp__studio__report_result'] }],
        interactionsConfig: '/d/i.json'
      })
    ).not.toContain('--mcp-config=/d/i.json')
  })
})

describe('Ticketlauf mit claude --bg bekommt minimap-interactions (Q96)', () => {
  it('nur die zusätzliche Datei: keine Einschränkung, die Server und Rechte des Nutzers bleiben', async () => {
    const world = interactionsWorld()
    const { result, launch } = await startedTicket(world)
    expect(result).toMatchObject({ sessionId: SESSION })
    const path = configOf(launch.args)
    expect(path).toMatch(/session-[0-9a-f-]+\.json$/)
    expect(launch.args.filter((arg) => arg.startsWith('--mcp-config'))).toEqual([`--mcp-config=${path}`])
    for (const limit of ['--strict-mcp-config', '--allowedTools', '--disallowedTools', '--safe-mode', '--restricted'])
      expect(launch.args.some((arg) => arg.startsWith(limit))).toBe(false)
    expect(launch.args.some((arg) => arg.startsWith('--append-system-prompt') || arg.startsWith('--settings'))).toBe(
      false
    )
    const file = world.fileOf(path!)
    expect(Object.keys(file!.mcpServers)).toEqual([INTERACTIONS_SERVER])
    expect(file!.mcpServers[INTERACTIONS_SERVER]!.env[INTERACTIONS_SKILL_VARIABLE]).toBeUndefined()
  })

  it('der MCP-Prozess löst sein Token ein, und ein Warten auf die Entscheidungsseite meldet den Lauf an', async () => {
    const world = interactionsWorld()
    const decisions = decisionWorld()
    world.controller.onWait(decisions.observe)
    const { launch } = await startedTicket(world)
    const token = tokenIn(world.fileOf(configOf(launch.args)!))
    const pipe = world.host.connect()
    expect(await pipe.send({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: worktree })).toEqual({
      id: 1,
      value: { bound: true }
    })
    const content = {
      type: 'choice',
      question: 'Weiter?',
      options: [
        { id: 'ja', label: 'Ja' },
        { id: 'nein', label: 'Nein' }
      ]
    }
    const created = await pipe.send({
      id: 2,
      op: 'call',
      tool: 'create_interaction',
      input: { requestKey: 'k1', content, waitMs: 20 }
    })
    expect(created).toMatchObject({ value: { state: 'pending' } })
    await vi.waitFor(async () =>
      expect(await decisions.store.list(environment)).toMatchObject([
        { sessionId: SESSION, ticket: TICKET, cwd: worktree, phase: 'active' }
      ])
    )
  })

  it('vor dem Wecken derselbe Pfad mit neuem Token; der alte gilt nicht mehr, ausgeschaltet steht kein Server darin', async () => {
    const on = { value: true }
    const world = interactionsWorld(on)
    const { launch } = await startedTicket(world)
    const path = configOf(launch.args)!
    const first = tokenIn(world.fileOf(path))
    await world.launch.sessions.wake(SESSION)
    const second = tokenIn(world.fileOf(path))
    expect(second).toBeDefined()
    expect(second).not.toBe(first)
    const old = world.host.connect()
    expect(await old.send({ id: 1, op: 'redeem', token: first, pid: 1, ppid: 2, cwd: worktree })).toMatchObject({
      reason: 'unauthorized'
    })
    on.value = false
    await world.launch.sessions.wake(SESSION)
    expect(world.fileOf(path)).toEqual({ mcpServers: {} })
  })

  it('ausgeschaltet: kein Schalter, keine Datei', async () => {
    const world = interactionsWorld({ value: false })
    const { launch } = await startedTicket(world)
    expect(configOf(launch.args)).toBeUndefined()
    expect(world.host.configs.size).toBe(0)
  })
})
