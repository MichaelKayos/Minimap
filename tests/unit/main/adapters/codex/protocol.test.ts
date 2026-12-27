import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { nativeStart } from '@src/shared/sessions/native-provider'
import { probeProtocol } from '@src/main/adapters/codex/protocol'
import type { CliCalls } from '@src/main/ports/agent-cli'
import { open, config, setup } from './test-server'

vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  execFile: (_file: string, _args: string[], _options: object, done: (error: null, stdout: string) => void) =>
    done(null, '')
}))

const FILE = '/opt/codex/codex'
let root: string
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'minimap-codex-protokoll-'))
})
afterAll(() => rm(root, { recursive: true, force: true }))

/** Was die Probe zu diesem Schema sagt: Es liegt im Zielordner, wie `codex` es dort ablegt. */
function inspected(documents: Record<string, unknown>) {
  const prepare: CliCalls['prepare'] = async (path, { env }) => {
    const folder = env!['CODEX_HOME']!
    for (const [name, value] of Object.entries(documents))
      await writeFile(join(folder, name + '.json'), JSON.stringify(value))
    return { path, provider: 'codex', mode: 'run', args: [], env: {}, stdin: '', program: FILE, environment: {} }
  }
  return probeProtocol({ prepare }, FILE, root)
}

function document(methods: Record<string, string>) {
  const definitions: Record<string, unknown> = {}
  const oneOf = Object.entries(methods).map(([name, value]) => {
    const [definition, ...fields] = value.split(' ')
    if (!definition) throw Error()
    const properties: Record<string, unknown> = Object.fromEntries(fields.map((key) => [key, {}]))
    const refs = { approvalPolicy: 'AskForApproval', sandboxPolicy: 'SandboxPolicy', sandbox: 'SandboxMode' }
    for (const [field, type] of Object.entries(refs))
      if (fields.includes(field)) properties[field] = { anyOf: [{ $ref: '#/definitions/' + type }] }
    definitions[definition] = { properties }
    return { properties: { method: { enum: [name] }, params: { $ref: '#/definitions/' + definition } } }
  })
  return { definitions, oneOf }
}
function fixture() {
  const client = document({
    initialize: 'InitializeParams clientInfo',
    'thread/start': 'ThreadStartParams cwd approvalPolicy modelProvider sandbox',
    'thread/resume': 'ThreadResumeParams cwd approvalPolicy modelProvider sandbox threadId',
    'model/list': 'ModelListParams limit',
    'turn/start': 'TurnStartParams threadId input model cwd approvalPolicy sandboxPolicy',
    'turn/interrupt': 'TurnInterruptParams threadId turnId'
  })
  const networkAccess = { type: 'boolean', default: false }
  Object.assign(client.definitions, {
    SandboxMode: { enum: ['read-only'] },
    AskForApproval: { oneOf: [{ enum: ['never'] }] },
    SandboxPolicy: { oneOf: [{ properties: { type: { enum: ['readOnly'] }, networkAccess } }] }
  })
  const notifications = document({
    'turn/completed': 'TurnCompletedNotification threadId turn',
    'item/agentMessage/delta': 'AgentMessageDeltaNotification threadId turnId delta'
  })
  const server = document({
    'item/commandExecution/requestApproval': 'CommandExecutionRequestApprovalParams threadId turnId itemId',
    'item/fileChange/requestApproval': 'FileChangeRequestApprovalParams threadId turnId itemId'
  })
  const inspect = () => inspected({ ClientRequest: client, ServerNotification: notifications, ServerRequest: server })
  return { client, notifications, server, networkAccess, inspect }
}

it('verlangt eine vollständige Leseschnittstelle und beide Freigabewege', async () => {
  const { inspect, networkAccess, server, notifications } = fixture()
  expect(await inspect()).toBe('approval')
  server.oneOf.pop()
  expect(await inspect()).toBe('read-only')
  networkAccess.default = true
  expect(await inspect()).toBe('blocked')
  networkAccess.default = false
  notifications.oneOf.pop()
  expect(await inspect()).toBe('blocked')
})
it('sperrt veränderte Pflichtparameter und fehlende Sandboxregeln', async () => {
  const { client, inspect } = fixture()
  client.definitions['ModelListParams'] = { properties: { limit: {}, project: {} }, required: ['project'] }
  expect(await inspect()).toBe('blocked')
  const other = fixture()
  delete other.client.definitions['AskForApproval']
  expect(await other.inspect()).toBe('blocked')
})
it('prüft ohne Kontozugriff und verweigert ungeprüfte Server auch bei bekannter Version', async () => {
  const { provider, models, binary } = setup(true)
  expect(await provider.inspectRuntime?.()).toEqual({ version: binary.version, protocol: 'approval', reason: null })
  binary.verified = false
  expect(await provider.inspectRuntime?.()).toEqual({
    version: binary.version,
    protocol: 'blocked',
    reason: 'incompatible'
  })
  expect(await provider.connection()).toMatchObject({ reason: 'incompatible' })
  expect(models).not.toHaveBeenCalled()
})
it('verwirft nach einem Update die Verbindung auch bei gleichem Zugang', async () => {
  const { provider, binary, emit, latest } = setup(true)
  expect(await provider.open(open, emit)).toHaveProperty('value')
  const old = latest()
  binary.version = '0.176.0'
  expect(await provider.inspectRuntime?.()).toMatchObject({ protocol: 'read-only' })
  const input = parse(nativeStart, {
    sessionId: open.sessionId,
    runId: 'new',
    config: { ...config, profile: 'approval' },
    prompt: 'Hallo',
    references: []
  })
  expect(await provider.start(input)).toHaveProperty('reason')
  expect(latest()).not.toBe(old)
  expect(latest().sent.some((row) => row['method'] === 'turn/start')).toBe(false)
})
