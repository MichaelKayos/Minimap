import { testSessionRegister } from '@tests/fakes/session-service'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { describe, expect, it, vi } from 'vitest'
import type { InboxThreadWriter } from '@src/main/agent-inbox'
import { inboxMessageDelivery } from '@src/main/ipc/plugins/inbox'
import { withWorkflowActors } from '@src/main/app/workflow-actors'
import { createCapabilities, type Capabilities } from '@src/main/ipc/plugins/capabilities'
import type { ExtensionHost } from '@src/main/ipc/plugins/extension-host'
import { hostCapabilities } from '@src/main/ipc/plugins/host-capabilities'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import type { RouteDependencies } from '@src/main/ipc/routes/all'
import type { WorkflowExecution } from '@src/main/workflows'
import { taskEffect } from '@src/shared/workflows/effects'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { createNativeFolders } from '@src/main/git'
import { pathPlatformFor } from '@src/shared/path-containment'
import type { Occupancy } from '@src/shared/sessions/checkout-occupancy'
import { pendingBackground } from '@src/main/sessions/background-writer'
import { dependencies, folder, pageId, releaseNewSessionsOf } from '../sessions/new-session-fakes'
import { sid } from '@tests/fakes/session-id'

const environment = absolutePath('/work')
const cwd = absolutePath('/checkout')
const shape = { x: 0, y: 0, width: 40, height: 30 }

/** Ein Register, in dem nur das Terminal von Claude Code steht. */
const claudeOnly = {
  targets: () => [targets.background],
  resolve: () => ({ instanceId: 'claude', terminal: { strategy: 'background' } })
}

type HostCall = ExtensionHost['callCapability']

/** Eine Nutzer-Erweiterung `bote`, die `message-delivery` aus ihrem Haupt-Teil über den Host anbietet (erweiterungen/35). */
function userDelivery(capabilities: Capabilities, callCapability: HostCall) {
  const bote = {
    key: 'bote',
    id: 'bote',
    code: '',
    manifest: { capabilities: ['message-delivery'] }
  } as unknown as MainPart
  const onParts: ExtensionHost['onParts'] = (listener) => (listener([bote]), { dispose: () => {} })
  const host = { callCapability, onParts }
  hostCapabilities({
    capabilities,
    host,
    keyOf: (id) => id,
    order: () => ['bote'],
    shownManifests: () => [{ id: 'bote' }],
    log: { error: vi.fn() }
  })
}
function message(target = 'human:local'): WorkflowExecution {
  const action = { kind: 'message', target, text: 'Prüfung abgeschlossen' }
  const settings = { action, completion: 'result', outputs: [{ name: 'threadId', type: 'string', required: true }] }
  const node: WorkflowNode = { ...shape, id: 'send', kind: 'service', settings }
  const definition: WorkflowDefinition = {
    id: 'review',
    name: 'Review',
    version: '1',
    nodes: [{ ...shape, id: 's', kind: 'start' }, node, { ...shape, id: 'e', kind: 'end' }],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'send' },
      { id: 'two', sourceId: 'send', targetId: 'e' }
    ]
  }
  const start = startWorkflow(definition, 'run')
  if ('reason' in start || !start.commands[0]) throw new Error('Auftrag fehlt')
  const command = start.commands[0]
  return {
    environment,
    node,
    command,
    secrets: new Map(),
    run: {
      runId: 'run',
      definition,
      checkpoints: [{ sequence: 1, at: 1, kind: 'start', state: start.state, issued: [command.invocationId] }]
    }
  }
}

function setup({ delivery = true, occupied = false as Occupancy } = {}) {
  const page = fakePage(1)
  const active = { name: 'Projekt', path: environment }
  const pages = [{ environment: active, page }]
  const ready = vi.fn(() => true)
  const create = vi.fn<InboxThreadWriter['create']>().mockResolvedValue({ ok: true, id: 'thread' })
  // Die Inbox bietet ihre Zustellung als Fähigkeit an (erweiterungen/26); ohne sie gibt es keinen Anbieter.
  const capabilities = createCapabilities(() => ['inbox'])
  if (delivery) capabilities.add('inbox', 'message-delivery', inboxMessageDelivery({ create }))
  const dispose = vi.fn()
  const reserve = vi.fn(async (): Promise<{ dispose: () => void } | undefined> => ({ dispose }))
  // Nur die tatsächlich benutzten Ports des Zusammenbaus sind hier besetzt.
  const nativeSessions = createNativeFolders({
    platform: 'posix',
    realPath: async (path) => path,
    directoryId: async (path) => path,
    linked: async () => [cwd],
    reserve: () => ({ dispose: vi.fn() }),
    occupied: async () => () => occupied
  })
  const parts = {
    nativeSessions,
    registry: { environmentPages: () => pages, environmentOf: () => active },
    opener: { openEnvironments: () => pages.map(({ environment }) => environment.path) },
    sessions: {},
    policy: { allows: () => true },
    providers: claudeOnly,
    preferences: { get: () => ({ reason: 'storage' }) },
    platform: { id: 'win32' },
    system: { dialog: { message: vi.fn() } },
    scopes: {},
    workflows: jsonWorkflows(fakeAppData()),
    files: memoryFiles({}),
    capabilities,
    claudeReady: { ready },
    worktrees: { reserveWorktreeShell: reserve }
  } as unknown as RouteDependencies
  const actors = withWorkflowActors(parts, fakeSetupShell(), { realPath: async (path) => path }).workflowActors
  if (!actors) throw new Error('Ausführer fehlen')
  const { authority, executors } = actors
  function authorize(node: WorkflowNode, root = environment) {
    const { definition } = message().run
    const effect = taskEffect(definition, node)
    if ('reason' in effect) throw new Error('Ziel fehlt')
    return authority({ environment: root, definition, node, effect })
  }
  function execute(input: WorkflowExecution) {
    const actor = executors.find((e) => e.available(input.node))
    if (!actor) throw new Error('Dienst fehlt')
    return actor.execute(input)
  }
  return {
    execute,
    authorize,
    ready,
    pages,
    create,
    reserve,
    dispose,
    nativeSessions,
    files: parts.files,
    capabilities
  }
}

describe('Ausführer im Hauptprozess', () => {
  it.each(['new', 'selected'])(
    'hält die Belegung nach verlorener Startbestätigung auch im Workflow (%s)',
    async (session) => {
      const page = fakePage(pageId())
      const platform = pathPlatformFor(process.platform)
      const dispose = vi.fn()
      const nativeSessions = createNativeFolders({
        platform,
        realPath: async (path) => path,
        directoryId: async (path) => path,
        linked: async () => [],
        reserve: () => ({ dispose }),
        occupied: async () => () => false
      })
      const background = pendingBackground(platform)
      const hold = vi.fn(background.hold)
      const run = vi.fn(async () => ({ stdout: 'backgrounded · kurz', stderr: '', exitCode: 0 }))
      const deps = dependencies(run)
      const id = sid('abc')
      const service = testSessionRegister(storedFile(memoryAppData().appData, APP_FILES.sessionRegister), {
        error: vi.fn()
      })
      service.start({
        handle: id,
        provider: 'claude',
        kind: 'terminal',
        holder: 'external',
        place: { environment: folder, cwd: folder }
      })
      service.finish(id, 'exited')
      const parts = {
        ...deps,
        nativeSessions: { ...nativeSessions, relations: () => ({ value: [] }) },
        sessions: {
          resume: {
            ...deps,
            service,
            reserveWorktreeShell: deps.worktrees.reserveWorktreeShell,
            cwdInEnvironment: async () => folder,
            inRemovedWorktree: () => false,
            whereabouts: async () => ({ running: false }),
            continuationOf: async () => undefined,
            worktreeOf: async () => undefined,
            holdStarting: vi.fn()
          }
        },
        registry: { environmentOf: () => ({ path: folder }) },
        opener: { openEnvironments: () => [folder] },
        policy: { allows: () => true },
        providers: claudeOnly,
        preferences: { get: () => ({ reason: 'storage' }) },
        claudeReady: { ready: () => true },
        scopes: { scopeOf: () => ({ alive: true }) },
        system: { dialog: { message: async () => 1 } },
        list: {
          holdBackground: hold,
          isHiddenSession: async () => false,
          environmentSessions: async () => [
            { id, cwd: folder, location: 'nowhere', status: 'ended', lastActivity: 1, archived: false }
          ]
        }
      } as unknown as RouteDependencies
      const actors = withWorkflowActors(parts, fakeSetupShell(), { realPath: async (path) => path }).workflowActors
      const node: WorkflowNode = {
        ...shape,
        id: 'send',
        kind: 'prompt',
        settings: { session, sessionName: id, prompt: 'Prüfe', completion: 'confirmation', rights: 'full' }
      }
      const input = { ...message(), node, page, environment: folder, stillAllowed: async () => true }
      try {
        const actor = actors?.executors.find((item) => item.available(node))
        expect(await actor?.execute(input)).toMatchObject({ value: { kind: 'unknown' } })
        expect(run).toHaveBeenCalledOnce()
        expect(hold).toHaveBeenCalledOnce()
        expect(dispose).not.toHaveBeenCalled()
        expect(await nativeSessions.claimWriter(folder, folder, { kind: 'direct', attended: true })).toEqual({
          reason: 'busy'
        })
        expect(await actor?.execute(input)).toMatchObject({ value: { kind: 'reject', blockedBy: 'checkout-busy' } })
        expect(run).toHaveBeenCalledOnce()
        const { attachId } = hold.mock.calls[0]![0]
        await background.begin()(new Map(), async () => [
          { sessionId: id, attachId, cwd: folder, kind: 'background', state: 'stopped' }
        ])
        expect(dispose).toHaveBeenCalledOnce()
      } finally {
        releaseNewSessionsOf(page)
        service.shutdown()
      }
    }
  )
  it.each([environment, cwd])(
    'blockiert schreibende Aufgaben vor der Wirkung in %s und lässt reine Nachrichten zu',
    async (folder) => {
      const { execute, nativeSessions, create, files } = setup()
      const held = await nativeSessions.claimWriter(environment, folder, { kind: 'direct' })
      if ('reason' in held) throw Error(held.reason)
      const request = message()
      const node: WorkflowNode = {
        ...shape,
        id: 'send',
        kind: 'service',
        settings: { rights: 'full', completion: 'result', action: { kind: 'file', target: 'a.md', text: 'Hi' } }
      }
      const write = vi.spyOn(files, 'update')
      const result = await execute({ ...request, node, cwd: folder })
      expect(result.value).toEqual({ kind: 'reject', blockedBy: 'checkout-busy' })
      expect(write).not.toHaveBeenCalled()
      await execute({ ...request, cwd: folder })
      expect(create).toHaveBeenCalledOnce()
      held.value.dispose()
      expect((await execute({ ...request, node, cwd: folder })).value.kind).toBe('complete')
    }
  )
  const open: Occupancy = { ids: ['offen'], labels: ['Navigation abstimmen'] }
  const command = { kind: 'command', target: 'build' }
  const script = { kind: 'script', target: 'pruefen/lint.mjs' }
  const file = { kind: 'file', target: 'a.md', text: 'Hi' }
  it.each<[string, object, Occupancy, true | undefined, boolean]>([
    ['ein bewusst gestarteter Befehl läuft neben einer offenen Session', command, open, undefined, true],
    ['ein bewusst gestartetes Skript läuft neben einer offenen Session', script, open, undefined, true],
    ['ein Befehl aus einem Auslöser wartet', command, open, true, false],
    ['ein Skript aus einem Auslöser wartet', script, open, true, false],
    ['eine Datei schreibt auch ein bewusster Start nicht daneben', file, open, undefined, false],
    ['solange dort eine Session startet oder stoppt, wartet jeder', command, 'blocked', undefined, false]
  ])('%s (ADR 0024)', async (_, action, occupied, unattended, runs) => {
    const { execute } = setup({ occupied })
    const request = message()
    const settings = { rights: 'full', completion: 'result', action }
    const node: WorkflowNode = { ...shape, id: 'send', kind: 'service', settings }
    // Der Widerruf hält den Schritt gleich nach der Reservierung an: Gefragt wird nur, wer den Ordner bekam.
    const stillAllowed = vi.fn(async () => false)
    const { value } = await execute({ ...request, run: { ...request.run, unattended }, node, stillAllowed })
    expect(value).toEqual(runs ? { kind: 'reject' } : { kind: 'reject', blockedBy: 'checkout-busy' })
    expect(stillAllowed).toHaveBeenCalledTimes(runs ? 1 : 0)
  })
  it('schützt die Arbeitskopie bis zur Rückkehr des Schritts und prüft nach Widerruf erneut', async () => {
    const { execute, nativeSessions } = setup()
    const request = message()
    const node: WorkflowNode = {
      ...shape,
      id: 'send',
      kind: 'service',
      settings: { rights: 'full', completion: 'result', action: { kind: 'command', target: 'build' } }
    }
    const check = vi.fn(async () => {
      const claim = await nativeSessions.claim(environment, undefined, true)
      expect(claim).toEqual({ reason: 'busy' })
      return false
    })
    expect(await execute({ ...request, node, cwd: environment, stillAllowed: check })).toEqual({
      value: { kind: 'reject' }
    })
    expect(check).toHaveBeenCalledOnce()
    expect(await nativeSessions.claim(environment, undefined, true)).toHaveProperty('value')
  })
  it('beachtet bei jeder Prüfung die aktuelle Umgebung, Verbindung und Sessionwahl', () => {
    const { authorize, ready, pages } = setup()
    const prompt: WorkflowNode = { ...shape, id: 'p', kind: 'prompt' }
    expect(authorize(prompt)).toEqual({
      allowed: true,
      connected: true,
      level: 'workspace',
      provider: targets.background
    })
    ready.mockReturnValue(false)
    expect(authorize(prompt).connected).toBe(false)
    ready.mockReturnValue(true)
    for (const mode of ['previous', 'named', 'selected']) {
      const settings = { session: mode, sessionName: 'review' }
      expect(authorize({ ...prompt, settings }).connected).toBe(false)
      expect(authorize({ ...prompt, settings: { ...settings, rights: 'edit' } }).connected).toBe(false)
      expect(authorize({ ...prompt, settings: { ...settings, rights: 'full' } })).toEqual({
        allowed: true,
        connected: true,
        level: 'full'
      })
    }
    expect(authorize({ ...shape, id: 'a', kind: 'agent', agentId: 'agent:reviewer' }).allowed).toBe(false)
    expect(authorize(message('agent:reviewer').node).allowed).toBe(false)
    expect(authorize(message().node, absolutePath('/other')).allowed).toBe(false)
    pages.length = 0
    expect(authorize(message().node).allowed).toBe(false)
  })
  it('veröffentlicht nur einen lokalen Hinweis und meldet unsichere Zustellung ohne Wiederholung', async () => {
    const { execute, create, reserve } = setup()
    expect(await execute(message())).toEqual({ value: { kind: 'complete', outputs: { threadId: 'thread' } } })
    expect(create).toHaveBeenCalledWith(environment, {
      kind: 'message',
      body: 'Prüfung abgeschlossen',
      to: ['human:local'],
      mode: 'addressed',
      expectsResponse: false,
      references: []
    })
    create.mockResolvedValueOnce({ reason: 'failed' })
    expect(await execute({ ...message(), cwd: environment })).toEqual({ value: { kind: 'unknown' } })
    expect(await execute(message('agent:reviewer'))).toEqual({ value: { kind: 'reject' } })
    expect(create).toHaveBeenCalledTimes(2)
    expect(reserve).not.toHaveBeenCalled()
  })
  it('ohne Beitrag zur Zustellung (ohne Inbox) lehnt der Dienst die Nachricht ab, wie ohne Inbox (erweiterungen/18)', async () => {
    const { execute, create, reserve } = setup({ delivery: false })
    expect(await execute(message())).toEqual({ value: { kind: 'reject' } })
    expect(create).not.toHaveBeenCalled()
    expect(reserve).not.toHaveBeenCalled()
  })
  it('antwortet der Anbieter unavailable (Start schlug fehl), lehnt der Dienst ab, statt unbekannt zu melden (erweiterungen/26)', async () => {
    const { execute, capabilities, reserve } = setup({ delivery: false })
    const deliver = vi.fn(async () => ({ reason: 'unavailable' as const }))
    capabilities.add('probe', 'message-delivery', { deliver })
    expect(await execute(message())).toEqual({ value: { kind: 'reject' } })
    expect(deliver).toHaveBeenCalledOnce()
    expect(reserve).not.toHaveBeenCalled()
  })
  it('eine Nutzer-Erweiterung stellt über den Erweiterungs-Host zu; nie gesendet lehnt ab, nach dem Senden ohne Antwort unbekannt (erweiterungen/35)', async () => {
    const { execute, capabilities, reserve } = setup({ delivery: false })
    const answers: Awaited<ReturnType<HostCall>>[] = [
      { output: { value: { threadId: 'vom-host' } } },
      { reason: 'not-sent' },
      { reason: 'timeout' }
    ]
    const callCapability = vi.fn<HostCall>(async () => answers.shift() ?? { reason: 'not-sent' })
    userDelivery(capabilities, callCapability)
    expect(await execute(message())).toEqual({ value: { kind: 'complete', outputs: { threadId: 'vom-host' } } })
    expect(callCapability).toHaveBeenCalledWith('bote', 'message-delivery', 'deliver', {
      environment,
      text: 'Prüfung abgeschlossen',
      target: 'human:local'
    })
    expect(await execute(message())).toEqual({ value: { kind: 'reject' } })
    expect(await execute(message())).toEqual({ value: { kind: 'unknown' } })
    expect(reserve).not.toHaveBeenCalled()
  })
  it('mit der Inbox steht die Nutzer-Erweiterung zurück: Die Inbox stellt zu (erweiterungen/35)', async () => {
    const { execute, capabilities, create } = setup()
    const callCapability = vi.fn<HostCall>(async () => ({ reason: 'not-sent' }))
    userDelivery(capabilities, callCapability)
    expect(await execute(message())).toEqual({ value: { kind: 'complete', outputs: { threadId: 'thread' } } })
    expect(create).toHaveBeenCalledOnce()
    expect(callCapability).not.toHaveBeenCalled()
  })
  it('hält die Reservierung bis zur Rückkehr des Dienstes und gibt sie genau einmal frei', async () => {
    const { execute, create, reserve, dispose } = setup()
    create.mockImplementationOnce(async () => {
      expect(dispose).not.toHaveBeenCalled()
      return { ok: true, id: 'published' }
    })
    const result = await execute({ ...message(), cwd, stillAllowed: async () => true })
    expect(result).toEqual({ value: { kind: 'complete', outputs: { threadId: 'published' } } })
    expect(reserve).toHaveBeenCalledWith(cwd)
    expect(dispose).toHaveBeenCalledOnce()
    expect(create).toHaveBeenCalledBefore(dispose)
  })
  it('verweigert belegte Worktrees und prüft nach der Reservierung einen Widerruf erneut', async () => {
    const { execute, create, reserve, dispose } = setup()
    reserve.mockResolvedValueOnce(undefined)
    let allowed = true
    reserve.mockImplementationOnce(async () => {
      allowed = false
      return { dispose }
    })
    const stillAllowed = vi.fn(async () => allowed)
    const input = { ...message(), cwd, stillAllowed }
    expect(await execute(input)).toEqual({ value: { kind: 'reject' } })
    expect(stillAllowed).not.toHaveBeenCalled()
    expect(dispose).not.toHaveBeenCalled()
    expect(await execute(input)).toEqual({ value: { kind: 'reject' } })
    expect(stillAllowed).toHaveBeenCalledOnce()
    expect(dispose).toHaveBeenCalledOnce()
    expect(create).not.toHaveBeenCalled()
  })
})
