/**
 * Der echte Haupt-Teil der Interaktionsseiten am echten Tor, mit Tokens je Session und der lokalen Tür (agenten-zugriff/26):
 * für die Operationen und den Umzug gespeicherter Sessions.
 */
import { expect, vi } from 'vitest'
import * as v from 'valibot'
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import {
  callerOfTokens,
  createAccessRegister,
  createAgentApiGate,
  createAgentDoor,
  createContributedOperations,
  createSessionTokens,
  sessionVariables
} from '@src/main/agent-api'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { interactionsMain } from '@src/main/ipc/plugins/interactions'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES } from '@src/main/ports/app-data'
import { createSettings } from '@src/main/settings'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import type { RunProvider } from '@src/shared/agent-api/caller'
import { agentApiReply, envelopeOf } from '@src/shared/agent-api/mcp-face'
import { absolutePath as at } from '@src/shared/brands'
import { interactionOperations } from '@src/shared/plugins/interactions/operations'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryFiles } from '@tests/fakes/memory-files'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'
import { sid } from '@tests/fakes/session-id'
import { codex as foreign } from '@tests/support/agent-api-example'
import { routeHarness } from '@tests/support/route-harness'

export const P = at('/projekt')
export const A = sid('11111111-1111-4111-8111-111111111111')
export const B = sid('22222222-2222-4222-8222-222222222222')
export const IDS = interactionOperations.map(({ id }) => id)
export type Id = (typeof IDS)[number]

export const content = {
  type: 'choice',
  question: 'Wer testet zuerst?',
  options: [
    { id: 'pilot', label: 'Pilot' },
    { id: 'all', label: 'Alle' }
  ]
}

/** Der Haupt-Teil mit gespeicherten Dateien `files`; `/projekt` ist offen und eingeschaltet. */
export function app({
  files = {} as Record<string, unknown>,
  choice = { enabled: true } as object | null,
  ports = {} as object
} = {}) {
  const memory = memoryAppData({ ...(choice && { [APP_FILES.interactionSettings]: { '/projekt': choice } }), ...files })
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn() }
  const profile = interactionProfileOf(memory.appData, log, 'posix')
  const contributions = createPluginContributions({ error: vi.fn() })
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const parts = {
    ports,
    platform: { id: 'linux' },
    interactionProfile: profile,
    files: memoryFiles({}),
    appFiles: { file: (name: string) => `/profil/${name}` },
    log,
    registry: {
      environmentPages: () => [{ environment: { path: P } }],
      pages: () => [],
      environmentOf: () => ({ path: P })
    },
    scopes: createConnectionScopes(() => {}),
    settings,
    contributions
  } as unknown as Parameters<typeof interactionsMain.routes>[1]['core']
  const contributed = createContributedOperations()
  routeHarness((router) =>
    switchMainPlugins([interactionsMain], router, parts, log, { settings, contributions, operations: contributed })
  )
  const access = createAccessRegister({
    now: Date.now,
    timer: () => ({ dispose: () => undefined }),
    preGranted: () => ({}),
    events: recordingEvents(),
    platform: 'posix'
  })
  const check = vi.spyOn(access, 'check')
  const gate = createAgentApiGate({ operations: [], handlers: {}, access, contributed })
  const tokens = createSessionTokens(undefined, { canonical: async (path) => path, platform: 'posix' })
  const callerOf = ({ agentToken }: { agentToken?: string | undefined }) =>
    agentToken === 'fremd'
      ? { ...foreign, environment: P }
      : callerOfTokens({ sessions: tokens, clients: { recognize: () => undefined } }, { agentToken }, 'cli')
  /** Ein Lauf mit Token; ohne `provider` eine Session ohne Lauf (Gemini im Terminal), mit `lasting` eine im Terminal. */
  function run(sessionId = A, provider: RunProvider | null = 'claude', lasting = false) {
    const issued = sessionVariables(
      tokens,
      () => P
    )({
      ...{ cwd: P, sessionId },
      ...(provider && { provider }),
      lasting
    })!
    const agentToken = issued.variables[AGENT_TOKEN_VARIABLE]!
    const answer = (operation: Id, input: object = {}, signal?: AbortSignal, folder: string = P) =>
      gate.answer({ operation, caller: callerOf({ agentToken }), input, folder, signal })
    /** Eine gelungene Antwort, geprüft gegen das Schema, das `tools/list` nennt, und die Obergrenze. */
    async function value(operation: Id, input: object = {}): Promise<Record<string, unknown>> {
      const reply = agentApiReply(await answer(operation, input))
      const envelope = envelopeOf(interactionOperations.find(({ id }) => id === operation)!)
      expect(v.safeParse(envelope, reply.structured).success, operation).toBe(true)
      expect(reply.structured, operation).toMatchObject({ ok: true })
      return reply.structured['result'] as Record<string, unknown>
    }
    return { ...issued, agentToken, answer, value, seen: () => gate.available(callerOf({ agentToken })) }
  }
  async function door() {
    const pair = memoryAgentDoor()
    await pair.host.open(createAgentDoor({ gate, callerOf }))
    return pair.client
  }
  return { run, door, gate, settings, profile, check, callerOf, tokens, memory, log }
}
