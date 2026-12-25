// Q96 (Nutzerentscheidung vom 21.12.2026, „wie beim Studio“), agenten-zugriff/27: Auch ein Ticketlauf des Autopiloten
// mit `claude --bg` bekommt den Server `minimap` über eine eigene Datei für `--mcp-config` mit eigenem Token.
// Terminal-Sessions bleiben ohne Einschränkungen; der Server kommt nur hinzu. Über den echten Startweg mit Ersatz-CLI,
// echten Tokens und echter Anmeldung: Wartet der Agent auf seine Entscheidungsseite, meldet die Inbox den Lauf unter
// seiner Session an (Q94).
import { basename } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createAutopilotDecisions, type AutopilotQuestionSessions } from '@src/main/agent-inbox'
import { createAutopilotDecisionStore } from '@src/main/adapters/app-data/decision-store'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import { createSessionServerFiles, createSessionTokens, sessionVariables } from '@src/main/agent-api'
import { profileDocument } from '@src/main/adapters/app-data/profile-document'
import { createBookController } from '@src/main/interaction-mcp'
import { autopilotDecisionWaits } from '@src/main/ipc/plugins/inbox/decision-waits'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { backgroundArgs } from '@tests/fakes/background-args'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { AGENT_DOOR_VARIABLE } from '@src/shared/agent-api/server-identity'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { APP_FILES } from '@src/main/ports/app-data'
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

useStartWorld()

const SESSION = sid('volle-id')
const configSchema = v.object({
  mcpServers: v.record(v.string(), v.object({ env: v.record(v.string(), v.string()) }))
})

/** Die Dateien der Sessions mit echten Tokens und ein Buch; `on`: die Agenten-API ist an. */
function serverWorld(on = { value: true }) {
  let ids = 0
  const controller = createBookController({
    now: () => Date.now(),
    newId: () => interactionIdFrom(`i${++ids}`)!,
    newEventId: () => eventIdFrom(`e${++ids}`)!
  })
  const tokens = createSessionTokens()
  const issue = sessionVariables(tokens, () => environment)
  const host = fakeLocalToolHost()
  const sessions = createSessionServerFiles({
    server: { command: 'minimap', args: ['--minimap-mcp-server=minimap'] },
    on: () => on.value,
    tokenOf(session) {
      const issued = issue(session)
      return issued && { ...issued, variables: { ...issued.variables, [AGENT_DOOR_VARIABLE]: 'tuer' } }
    },
    files: host,
    stored: profileDocument(memoryAppData().appData, APP_FILES.sessionServerFiles),
    log: { error: vi.fn() },
    running: async () => true
  })
  /** Der Inhalt der Datei hinter `--mcp-config=<Pfad>`. */
  const fileOf = (path: string) => {
    const text = host.configs.get(basename(path, '.json'))
    return text === undefined ? undefined : v.parse(configSchema, JSON.parse(text))
  }
  return { controller, tokens, host, sessions, fileOf }
}

/** Die Anmeldung wie in der Inbox: Koordinator mit echtem Speicher, Läufe aus dem Verlauf des Autopiloten. */
function decisionWorld() {
  const store = createAutopilotDecisionStore(memoryAppData().appData, { error: vi.fn() }, 'posix')
  const sessions: AutopilotQuestionSessions = {
    lease: async (_id, work) => work(),
    takeOver: async (_id, stop) => stop(),
    isTyping: () => false,
    inspect: vi.fn(async () => ({ state: 'busy' as const })),
    resumable: async () => ({ value: true }),
    stop: vi.fn<AutopilotQuestionSessions['stop']>(async () => ({ value: true })),
    resume: vi.fn<AutopilotQuestionSessions['resume']>(async () => ({ value: true }))
  }
  const coordinator = createAutopilotDecisions({ runs: store, sessions, decisions: () => undefined, body: () => '' })
  const observe = autopilotDecisionWaits({
    coordinator,
    runsOf: () => [{ ticket: TICKET, start: 500, result: 'running', sessionId: SESSION, worktree }],
    log: { error: vi.fn() }
  })
  return { store, observe }
}

async function startedTicket(world: ReturnType<typeof serverWorld>) {
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(runClaude)
  const result = await startTicketUnattended({ ...deps, sessionServerFiles: world.sessions }, environment, TICKET, {})
  return { result, launch: launchOf(runClaude) }
}

const configOf = (args: readonly string[]) =>
  args.find((arg) => arg.startsWith('--mcp-config='))?.slice('--mcp-config='.length)

const tokenIn = (file: v.InferOutput<typeof configSchema> | undefined) =>
  file?.mcpServers['minimap']?.env[AGENT_TOKEN_VARIABLE]

describe('Argumente eines Terminal-Starts mit dem Server (Q96)', () => {
  it('genau eine Datei mehr, sonst dieselben Argumente wie ohne, auch neben dem Arbeitsstand-Zugang', () => {
    const start = {
      folder: '',
      model: 'opus',
      permissionMode: 'auto' as const,
      workContextConfig: '/d/wc.json',
      prompt: 'Los jetzt'
    }
    const plain = backgroundArgs(start)
    const added = backgroundArgs({ ...start, sessionServerConfig: '/d/session-1.json' })
    expect(added.filter((arg) => arg !== '--mcp-config=/d/session-1.json')).toEqual(plain)
    expect(added).toHaveLength(plain.length + 1)
    // Neben Studio und Erweiterung (eigener Server, `--strict-mcp-config`) kommt er nicht dazu.
    expect(
      backgroundArgs({
        folder: '',
        toolConfigs: [{ server: 'studio', config: '/d/s.json', allowedTools: ['mcp__studio__report_result'] }],
        sessionServerConfig: '/d/i.json'
      })
    ).not.toContain('--mcp-config=/d/i.json')
  })
})

describe('Ticketlauf mit claude --bg bekommt minimap (Q96)', () => {
  it('nur die zusätzliche Datei: keine Einschränkung, die Server und Rechte des Nutzers bleiben', async () => {
    const world = serverWorld()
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
    expect(Object.keys(file!.mcpServers)).toEqual(['minimap'])
  })

  it('das Token gehört Session und Worktree des Laufs, und ein Warten auf die Entscheidungsseite meldet den Lauf an', async () => {
    const world = serverWorld()
    const decisions = decisionWorld()
    world.controller.onWait(decisions.observe)
    const { launch } = await startedTicket(world)
    const held = world.tokens.recognize(tokenIn(world.fileOf(configOf(launch.args)!))!)
    expect(held).toMatchObject({ environment, sessionId: SESSION, run: { provider: 'claude' } })
    const { provider: principal, workdir, runId } = held!.run!
    const caller = { environmentId: environment, workdir, principal, sessionId: held!.sessionId!, runId }
    const content = {
      type: 'choice',
      question: 'Weiter?',
      options: [
        { id: 'ja', label: 'Ja' },
        { id: 'nein', label: 'Nein' }
      ]
    }
    const request = v.parse(interactionRequestSchema, {
      tool: 'create_interaction',
      input: { requestKey: 'k1', content, waitMs: 20 }
    })
    const created = await world.controller.call(caller, request, new AbortController().signal)
    expect(created).toMatchObject({ value: { state: 'pending' } })
    await vi.waitFor(async () =>
      expect(await decisions.store.list(environment)).toMatchObject([
        { sessionId: SESSION, ticket: TICKET, cwd: worktree, phase: 'active' }
      ])
    )
  })

  it('vor dem Wecken derselbe Pfad mit neuem Token; der alte gilt nicht mehr, ausgeschaltet steht kein Server darin', async () => {
    const on = { value: true }
    const world = serverWorld(on)
    const { launch } = await startedTicket(world)
    const path = configOf(launch.args)!
    const first = tokenIn(world.fileOf(path))
    await world.sessions.wake(SESSION)
    const second = tokenIn(world.fileOf(path))
    expect(second).toBeDefined()
    expect(second).not.toBe(first)
    expect(world.tokens.ended(first!)).toBe(true)
    on.value = false
    await world.sessions.wake(SESSION)
    expect(world.fileOf(path)).toEqual({ mcpServers: {} })
  })

  it('ausgeschaltet: kein Schalter, keine Datei', async () => {
    const world = serverWorld({ value: false })
    const { launch } = await startedTicket(world)
    expect(configOf(launch.args)).toBeUndefined()
    expect(world.host.configs.size).toBe(0)
  })
})
