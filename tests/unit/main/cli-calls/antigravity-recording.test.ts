/**
 * Aufzeichnung der Aufrufe von Antigravity (`agy`, cli-aufrufe/05): Argument für Argument der Stand vor der Migration
 * auf den Startdienst, unter `fixtures/cli-aufrufe/antigravity-<weg>/<fall>.json`, seither über ihn verglichen.
 * Prompt und Ausgabeschema prüft das Prompt-Modul; hier stehen sie als `<prompt>` und `<schema>`. Von der Umgebung
 * steht nur, was zur geerbten dazukommt. Die Probe `agy --help` ist eine Ergänzung und nicht Teil der Aufzeichnung.
 * Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import { createGeminiCli, type GeminiCliRunOutput } from '@src/main/adapters/gemini-provider/cli'
import { createGeminiDirectTerminal } from '@src/main/adapters/gemini-provider/interactive'
import { geminiTurns, type GeminiPrintOptions } from '@src/main/adapters/gemini-provider/turns'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import type { StartInput } from '@src/shared/sessions/provider-io'
import { sid } from '@tests/fakes/session-id'
import { agyCalls } from '@tests/fakes/agy-calls'

const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')
const BINARY = '/opt/agy/bin/agy'
const NOW = 1_700_000_000_000
const session = sid('22222222-2222-4222-8222-222222222222')
const baseEnv = { PATH: '/usr/bin' }
const endpoint = { MINIMAP_MCP_TOKEN: 'mm_token', MINIMAP_MCP_PORT: '47615' }

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = JSON.stringify(value, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

/** Prompt und Schema sind Sache des Prompt-Moduls; der Aufruf nennt nur ihre Stelle. */
const neutral = (args: readonly string[]) =>
  args.map((arg) => {
    if (arg.startsWith('--print=')) return '--print=<prompt>'
    if (arg.startsWith('--json-schema=')) return '--json-schema=<schema>'
    return arg
  })

interface TurnCase {
  input?: Partial<TurnInput>
  environment?: boolean
}

const turnCases: Record<string, TurnCase> = {
  lesen: {},
  bearbeiten: { input: { capabilityProfile: 'workspace' } },
  voll: { input: { capabilityProfile: 'full' } },
  'fortsetzen-modell-effort': {
    input: { session: { kind: 'resume', id: session }, model: 'gemini-4-neon-high', effort: 'high' }
  },
  endpunkt: { environment: true }
}

it.each(Object.entries(turnCases))('Turn %s wie aufgezeichnet', async (name, item) => {
  const captured: { binary: string; args: readonly string[]; options: GeminiPrintOptions }[] = []
  const turns = geminiTurns({
    calls: agyCalls({ file: BINARY }, async (binary, args, options) => {
      captured.push({ binary, args, options })
      return { exitCode: 0, stderr: '' }
    }),
    access: async () => 'signed-in',
    now: () => NOW,
    ...(item.environment && { environment: () => endpoint })
  })
  const input: TurnInput = {
    cwd: absolutePath('/projekt'),
    threadId: 'faden',
    agentId: 'pruefer',
    deliveryId: 'zustellung',
    runId: 'lauf',
    session: { kind: 'new', id: sid('11111111-1111-4111-8111-111111111111') },
    prompt: 'Text',
    capabilityProfile: 'read-only',
    deadline: NOW + 95_000,
    ...item.input
  }
  for await (const _event of turns.startTurn(input, new AbortController().signal));
  expect(captured).toHaveLength(1)
  const [{ binary, args, options }] = captured as [(typeof captured)[number]]
  expect(binary).toBe(BINARY)
  expect(options).toMatchObject({ cwd: '/projekt', deadline: NOW + 95_000 })
  expectRecorded('antigravity-turn/' + name, { args: neutral(args), env: options.env, stdin: 'ignore' })
})

it('Proben wie aufgezeichnet', async () => {
  const calls: { binary: string; args: readonly string[]; options: unknown }[] = []
  const cli = createGeminiCli(agyCalls({ file: BINARY, environment: baseEnv }), {
    run: async (binary, args, { env, ...options }): Promise<GeminiCliRunOutput> => {
      // Die Aufzeichnung nennt nur, was zur geerbten Umgebung dazukommt: nichts.
      expect(env).toEqual(baseEnv)
      calls.push({ binary, args, options })
      return { ok: true, stdout: '', stderr: '', exitCode: 0 }
    }
  })
  const probes = {
    anmeldung: () => cli.authStatus(),
    modelle: () => cli.listModels(),
    gespraeche: () => cli.listConversationsRaw(),
    'gespraeche-probe': () => cli.probeList()
  }
  for (const [name, probe] of Object.entries(probes)) {
    calls.length = 0
    await probe()
    expect(calls, name).toHaveLength(1)
    const [{ binary, args, options }] = calls as [(typeof calls)[number]]
    expect(binary).toBe(BINARY)
    expectRecorded('antigravity-probe/' + name, { args, options })
  }
})

const worktree = { MINIMAP_WORKTREE: 'feat-x', MINIMAP_PORT_BASE: '4100' }

const direct = createGeminiDirectTerminal(agyCalls({ file: BINARY, environment: baseEnv }), () => '/daten', 'darwin')
const start = (input: Partial<StartInput>, env?: Record<string, string>) =>
  direct.startCommand({ folder: '', ...input }, absolutePath('/projekt'), env)

const terminalCases: Record<string, () => ReturnType<typeof start>> = {
  leer: () => start({}),
  'modell-modus-effort-prompt': () =>
    start({ model: 'gemini-4-neon-high', profile: 'workspace', effort: 'high', prompt: 'Erkläre das Modul' }, worktree),
  'nur-modus': () => start({ model: '  ', profile: 'read-only' }),
  'leerer-prompt': () => start({ prompt: '   ' }, worktree),
  fortsetzen: () => direct.resumeCommand(session, '/projekt', worktree)
}

it.each(Object.entries(terminalCases))('Terminal %s wie aufgezeichnet', async (name, build) => {
  const built = await build()
  if (!built.ok) throw new Error(built.failure.kind)
  const { file, args, env, startMarker } = built.value
  expect(file).toBe(BINARY)
  expect(startMarker).toBeNull()
  expectRecorded('antigravity-terminal/' + name, { args, env })
})
