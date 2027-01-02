/**
 * Aufträge im Workflow mit jedem registrierten Anbieter (workflows/82). Der Anbieter `neu` steht in keiner Liste der
 * App: Was hier geht, geht mit jedem Modul, das sich im Register anmeldet, ohne Änderung an den Workflows.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { testSessionRegister } from '@tests/fakes/session-service'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { withWorkflowActors } from '@src/main/app/workflow-actors'
import { workflowAgents } from '@src/main/app/workflow-agents'
import type { RouteDependencies } from '@src/main/ipc/routes/all'
import { createProviderRegistry } from '@src/main/providers'
import type { AccountHold } from '@src/main/ports/unattended-account'
import { createSessionEvents } from '@src/main/sessions/session-events'
import { historyInEnvironment } from '@src/main/sessions'
import { buildPlan } from '@src/main/workflows/policy/plan'
import type { WorkflowExecution } from '@src/main/workflows'
import { absolutePath, type SessionId } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import type { NativeStart } from '@src/shared/sessions/native-provider'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { proposedValues } from '@src/shared/workflows/proposal'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fakePage } from '@tests/fakes/connection'
import { fakeAppData } from '@tests/fakes/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { memoryFiles } from '@tests/fakes/memory-files'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { fakeSetupShell } from '@tests/fakes/setup-shell'

const environment = absolutePath('/work')
const arbeit = 'claude:arbeit'
const box = { x: 0, y: 0, width: 40, height: 30 }
const cleanup: (() => void)[] = []
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose()
})

function definitionOf(settings: Record<string, unknown>, base: Record<string, unknown> = {}): WorkflowDefinition {
  return {
    id: 'w',
    name: 'W',
    version: '1',
    settings: base,
    lanes: [],
    nodes: [
      { ...box, id: 's', kind: 'start' },
      { ...box, id: 'p', kind: 'prompt', settings: { prompt: 'Prüfe', completion: 'confirmation', ...settings } },
      { ...box, id: 'e', kind: 'end' }
    ],
    flows: [
      { id: 'a', sourceId: 's', targetId: 'p' },
      { id: 'b', sourceId: 'p', targetId: 'e' }
    ]
  }
}
const promptNode = (definition: WorkflowDefinition): WorkflowNode => definition.nodes[1]!

function setup({
  ready = true,
  answer = 'Fertig',
  busy = false,
  writes = false,
  able = false,
  accounts = false,
  hold = undefined as AccountHold | undefined,
  off = [] as string[]
} = {}) {
  const started = vi.fn<(input: NativeStart) => void>()
  const fake = fakeNativeProvider('complete', 'neu', (input, finish) => {
    started(input)
    finish(answer)
  })
  const native = writes
    ? {
        ...fake,
        async capabilities() {
          const reply = await fake.capabilities()
          if ('reason' in reply) return reply
          const features = { 'file-approval': 'confirmed', 'command-approval': 'confirmed' } as const
          const { value } = reply
          return {
            value: {
              ...value,
              profiles: ['read-only' as const, 'approval' as const],
              features: { ...value.features, ...features }
            }
          }
        }
      }
    : fake
  const registry = createProviderRegistry()
  const availability = async () => ({ value: { models: [{ id: 'opus', efforts: ['low'], defaultEffort: null }] } })
  // Dasselbe Modul als zwei Konten von Claude (mehrere-konten/08): `claude:arbeit` ist das Standardkonto des Ordners.
  const chats = ['claude', arbeit].map((id) => {
    const startedIn = vi.fn()
    return {
      startedIn,
      native: fakeNativeProvider('complete', id, (input, finish) => (startedIn(input), finish(answer)))
    }
  })
  const background = { strategy: 'background', jobs: {} as never, availability } as const
  const terminal = able ? { ...background, unattended: true as const } : background
  registry.register({ instanceId: 'claude', terminal, ...(accounts && { native: chats[0]!.native }) })
  if (accounts) registry.register({ instanceId: arbeit, terminal, native: chats[1]!.native })
  registry.register({ instanceId: 'neu', native })
  const allows = vi.fn(
    (_root: string, use: { instanceId: string; existing?: boolean }) => !!use.existing || !off.includes(use.instanceId)
  )
  const claim = vi.fn(fakeNativeFolders().claim)
  if (busy)
    claim.mockImplementation(async (path, _key, writer) =>
      writer ? { reason: 'busy' } : { value: { path, key: 'root', dispose: () => undefined } }
    )
  const data = nativeAppData()
  const service = testSessionRegister(storedFile(data, APP_FILES.sessionRegister), { error: vi.fn() })
  const nativeSessions = testSessions(
    data,
    native,
    { ...fakeNativeFolders(), claim },
    undefined,
    allows,
    service.ownership,
    chats.map((chat) => chat.native),
    {
      sessionRegister: service,
      sessions: createSessionEvents({ sessionRegister: service, environments: () => [], sink: undefined })
    }
  )
  cleanup.push(() => nativeSessions.dispose())
  cleanup.push(() => service.shutdown())
  const page = fakePage(1)
  const project = { name: 'Projekt', path: environment }
  const message = vi.fn(async () => 1)
  const preferences = { get: vi.fn(() => ({ value: { primary: targets.background, folder: null } })) }
  const parts = {
    nativeSessions,
    providers: registry,
    preferences,
    unattendedAccount: {
      of: () => arbeit,
      stopIn: (_root: string, id: string) => (off.includes(id) ? ('account-off' as const) : undefined),
      hold: async (id?: string) => (id === arbeit ? hold : undefined)
    },
    policy: { allows },
    claudeReady: { ready: () => ready },
    registry: { environmentPages: () => [{ environment: project, page }], environmentOf: () => project },
    opener: { openEnvironments: () => [project.path] },
    sessions: { resume: { cli: {}, service } },
    platform: { id: 'linux' },
    system: { dialog: { message } },
    scopes: { scopeOf: () => ({ alive: true }) },
    workflows: jsonWorkflows(fakeAppData()),
    files: memoryFiles({}),
    prompts: { filled: catalogueTexts('de') },
    worktrees: {}
  } as unknown as RouteDependencies
  const actors = withWorkflowActors(parts, fakeSetupShell(), { realPath: async (path) => path }).workflowActors
  if (!actors) throw new Error('Ausführer fehlen')
  const { authority, executors, agents, unattended } = actors
  const plan = (definition: WorkflowDefinition) => {
    const built = buildPlan(environment, definition, 'w.bpmn', authority)
    if ('reason' in built) throw new Error(built.reason)
    return built.plan.permissions
  }
  async function execute(definition: WorkflowDefinition) {
    const start = startWorkflow(definition, 'run')
    if ('reason' in start || !start.commands[0]) throw new Error('Auftrag fehlt')
    const command = start.commands[0]
    const input: WorkflowExecution = {
      environment,
      node: promptNode(definition),
      command,
      page,
      secrets: new Map(),
      stillAllowed: async () => true,
      run: {
        runId: 'run',
        definition,
        checkpoints: [{ sequence: 1, at: 1, kind: 'start', state: start.state, issued: [command.invocationId] }]
      }
    }
    const { value } = await executors.find((item) => item.available(input.node))!.execute(input)
    const sessionId =
      value.kind === 'ask' ? (JSON.parse(value.questionId) as { sessionId: SessionId }).sessionId : undefined
    return { value, sessionId }
  }
  const [first, second] = chats.map((chat) => chat.startedIn)
  return {
    ...{ execute, plan, agents, started, page, preferences, nativeSessions, message, allows, claim, authority },
    ...{ unattended, registry },
    startedIn: { first: first!, arbeit: second! }
  }
}
const neu = { instanceId: 'neu', kind: 'native' }
const chat = { instanceId: 'claude', kind: 'native' }

describe('Konto eines Auftrags (mehrere-konten/08)', () => {
  it('bietet Claude einmal an und startet den Chat im Standardkonto des Ordners', async () => {
    const { execute, agents, startedIn, nativeSessions } = setup({ accounts: true })
    expect(agents?.(environment).map(({ instanceId }) => instanceId)).not.toContain(arbeit)
    const { sessionId } = await execute(definitionOf({ provider: chat }))
    expect(startedIn.arbeit).toHaveBeenCalledOnce()
    expect(startedIn.first).not.toHaveBeenCalled()
    const found = nativeSessions.find(environment, sessionId!)
    expect('value' in found && found.value.snapshot.providerId).toBe(arbeit)
  })
  it('wartet im Chat mit dem Grund, statt im ersten Konto zu starten', async () => {
    const { execute, startedIn, nativeSessions } = setup({ accounts: true, hold: { reason: 'account-missing' } })
    expect((await execute(definitionOf({ provider: chat }))).value).toEqual({
      kind: 'reject',
      blockedBy: 'account-missing'
    })
    expect(startedIn.first).not.toHaveBeenCalled()
    expect(nativeSessions.list(environment)).toEqual({ value: [] })
  })
  it('startet im Standardkonto, auch wenn das erste Konto im Projekt aus ist (mehrere-konten/18)', async () => {
    const { execute, startedIn } = setup({ accounts: true, off: ['claude'] })
    await execute(definitionOf({ provider: chat }))
    expect(startedIn.arbeit).toHaveBeenCalledOnce()
    expect(startedIn.first).not.toHaveBeenCalled()
  })
  it('wartet ohne Anbieter im Schritt auf den bevorzugten, wenn dessen Konto aus ist, statt zu wechseln', async () => {
    const { execute, started, startedIn, preferences } = setup({ accounts: true, off: ['neu'] })
    preferences.get.mockReturnValue({ value: { primary: neu, folder: null } } as never)
    expect((await execute(definitionOf({}))).value).toEqual({ kind: 'reject', blockedBy: 'account-off' })
    expect(started).not.toHaveBeenCalled()
    expect(startedIn.arbeit).not.toHaveBeenCalled()
  })
  it('nimmt kein Konto aus einer Workflow-Datei an', async () => {
    const { execute, startedIn } = setup({ accounts: true })
    const { value } = await execute(definitionOf({ provider: { instanceId: arbeit, kind: 'native' } }))
    expect(value).toEqual({ kind: 'fail' })
    expect(startedIn.arbeit).not.toHaveBeenCalled()
  })
})

describe('Anbieter eines Auftrags', () => {
  it('bietet einen neu registrierten Anbieter an und startet ihn im Chat, mit seinem Modell', async () => {
    const { execute, agents, started, page } = setup()
    expect(agents?.(environment)).toEqual([targets.background, neu])
    const { sessionId } = await execute(definitionOf({ provider: neu }))
    expect(started).toHaveBeenCalledOnce()
    expect(started.mock.calls[0]![0]).toMatchObject({ prompt: 'Prüfe', config: { model: 'm', profile: 'read-only' } })
    expect(page.send).toHaveBeenCalledWith('terminal.show', sessionId)
  })
  it('nennt den Anbieter im Startplan und verlangt für jeden eine eigene Freigabe', () => {
    const { plan } = setup()
    const own = plan(definitionOf({}))[0]!
    const other = plan(definitionOf({ provider: neu }))[0]!
    expect(own.provider).toEqual(targets.background)
    // Der Schlüssel von vor der Anbieterwahl gilt weiter.
    expect(own.key).toBe(JSON.stringify(['prompt', 'new', 'read-only', '']))
    expect(other.provider).toEqual(neu)
    expect(other.key).not.toBe(own.key)
  })
  it('nimmt ohne Angabe den Anbieter der Umgebung, sonst den ersten, der starten kann', () => {
    const { plan, preferences } = setup()
    preferences.get.mockReturnValue({ value: { primary: neu, folder: null } } as never)
    expect(plan(definitionOf({}))[0]?.provider).toEqual(neu)
    // Ein Kurzname von Claude Code stammt aus einem Workflow von vor der Anbieterwahl.
    expect(plan(definitionOf({ model: 'opus' }))[0]?.provider).toEqual(targets.background)
    expect(setup({ ready: false }).plan(definitionOf({}))[0]?.provider).toEqual(neu)
  })
  it('vererbt Modell und Aufwand nicht an einen anderen Anbieter', async () => {
    const { execute, started } = setup()
    await execute(definitionOf({ provider: neu }, { model: 'opus', effort: 'max' }))
    expect(started.mock.calls[0]![0].config).toMatchObject({ model: 'm', effort: null })
  })
  it.each([
    ['unbekannten Anbieter', { provider: { instanceId: 'fremd', kind: 'native' } }],
    ['unbekanntes Modell', { provider: neu, model: 'fremd' }],
    ['Rechte, die der Anbieter nicht hat', { provider: neu, rights: 'workspace' }]
  ])('startet nichts für %s', async (_, settings) => {
    const { execute, started, nativeSessions } = setup()
    expect((await execute(definitionOf(settings))).value).toEqual({ kind: 'fail' })
    expect(started).not.toHaveBeenCalled()
    expect(nativeSessions.list(environment)).toEqual({ value: [] })
  })
  it('belegt den Ordner für einen schreibenden Auftrag nur einmal und wartet, wenn er belegt ist', async () => {
    const writing = definitionOf({ provider: neu, rights: 'workspace' })
    const free = setup({ writes: true })
    expect((await free.execute(writing)).value.kind).toBe('ask')
    expect(free.started.mock.calls[0]![0].config.profile).toBe('approval')
    const { execute, started, nativeSessions } = setup({ writes: true, busy: true })
    expect((await execute(writing)).value).toEqual({ kind: 'reject', blockedBy: 'checkout-busy' })
    expect(started).not.toHaveBeenCalled()
    // Es bleibt keine leere Session zurück.
    expect(nativeSessions.list(environment)).toEqual({ value: [] })
  })
  it('liest die Vorschlagswerte aus dem Verlauf der nativen Session', async () => {
    const outputs = [{ name: 'fazit', type: 'string' }]
    const { execute, nativeSessions } = setup({ answer: '```minimap-values\n{"fazit":"gut"}\n```' })
    const definition = definitionOf({ provider: neu, outputs })
    const { sessionId } = await execute(definition)
    const read = { native: nativeSessions, cwdInEnvironment: vi.fn(), historyOf: vi.fn() }
    const history = await historyInEnvironment(read, environment, sessionId!)
    if ('reason' in history) throw Error(history.reason)
    expect(proposedValues(promptNode(definition), history.value)).toEqual(new Map([['fazit', 'gut']]))
    expect(read.historyOf).not.toHaveBeenCalled()
  })
  it('führt eine native Session nach der Bestätigung mit den Rechten ihres letzten Laufs weiter', async () => {
    const { execute, started, message } = setup()
    const { sessionId } = await execute(definitionOf({ provider: neu }))
    const again = definitionOf({ session: 'selected', sessionName: sessionId, rights: 'full' })
    message.mockResolvedValueOnce(0)
    expect((await execute(again)).value).toEqual({ kind: 'fail' })
    expect(started).toHaveBeenCalledOnce()
    expect((await execute(again)).sessionId).toBe(sessionId)
    expect(started).toHaveBeenCalledTimes(2)
    expect(started.mock.calls[1]![0].config.profile).toBe('read-only')
  })
  it('prüft die Regel der Umgebung mit Anbieter und Art, bevor etwas startet', async () => {
    const { execute, started, allows } = setup()
    allows.mockReturnValue(false)
    expect((await execute(definitionOf({ provider: neu }))).value).toEqual({ kind: 'fail' })
    expect(started).not.toHaveBeenCalled()
    expect(allows).toHaveBeenCalledWith(
      environment,
      expect.objectContaining({ instanceId: 'neu', kind: 'native' }),
      environment
    )
  })
  it('nimmt ein direktes Terminal nur, wenn Minimap seine Sessions wiederfindet, und prüft Modell und Aufwand', async () => {
    const registry = createProviderRegistry()
    const availability = async () => ({ value: { models: [{ id: 'gross', efforts: ['tief'], defaultEffort: null }] } })
    const launch = vi.fn()
    for (const instanceId of ['mit', 'ohne'])
      registry.register({ instanceId, terminal: { strategy: 'direct', launch, availability } })
    const agents = workflowAgents({
      providers: registry,
      preferences: { get: () => ({ reason: 'storage' }) },
      claudeReady: { ready: () => true },
      nativeSessions: {},
      directTerminalFor: (id?: string) => (id === 'mit' ? {} : undefined)
    } as unknown as Parameters<typeof workflowAgents>[0])
    const [target, ...rest] = agents.list(environment)
    expect(target).toEqual({ instanceId: 'mit', kind: 'terminal' })
    expect(rest).toEqual([])
    expect(await agents.accepts(target!, {})).toBe(true)
    expect(await agents.accepts(target!, { model: 'gross', effort: 'tief' })).toBe(true)
    expect(await agents.accepts(target!, { model: 'fremd' })).toBe(false)
    expect(await agents.accepts(target!, { effort: 'max' })).toBe(false)
  })
})

describe('Autopilot ohne Menschen (workflows/74)', () => {
  it('nimmt nur Anbieter, die unbeaufsichtigt starten und dabei Werkzeuge verweigern', () => {
    expect(setup().unattended?.(environment, [definitionOf({})])).toBe(false)
    const { unattended } = setup({ able: true })
    expect(unattended?.(environment, [definitionOf({})])).toBe(true)
    expect(unattended?.(environment, [definitionOf({ provider: neu })])).toBe(false)
  })

  it('prüft auch aufgerufene Workflows und weist eine bestehende Session ab', () => {
    const { unattended } = setup({ able: true })
    expect(unattended?.(environment, [definitionOf({}), definitionOf({ provider: neu })])).toBe(false)
    expect(unattended?.(environment, [definitionOf({ session: 'named:Review', rights: 'full' })])).toBe(false)
  })
})
