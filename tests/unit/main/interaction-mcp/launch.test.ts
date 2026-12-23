/**
 * Aktivierung und Vorbereitung eines Laufs (agent-driven-interactions/02, Q75):
 * aus ohne Eintrag, nur die ausdrücklich aktivierte Umgebung bekommt den
 * Server, nie ein Build ohne MCP-Prozess (`server` fehlt); Token je Lauf in einer
 * eigenen Datei, die mit dem Ende des Laufs verschwindet.
 */
import { describe, expect, it, vi } from 'vitest'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath as at } from '@src/shared/brands'
import {
  INTERACTIONS_SERVER,
  INTERACTIONS_SKILL_VARIABLE,
  INTERACTIONS_TOKEN_VARIABLE
} from '@src/shared/interactions/mcp'
import {
  createBookController,
  createInteractionGateway,
  createInteractionLaunch,
  createInteractionSettings,
  environmentOfRun,
  type RunPlaces
} from '@src/main/interaction-mcp'
import type { PreparedInteractions } from '@src/main/ports/interaction-launch'
import type { PathPlatform } from '@src/shared/path-containment'
import { memoryAppData } from '../../../fakes/app-data'
import { fakeLocalToolHost } from '../../../fakes/local-tool-host'
import { sid } from '../../../fakes/session-id'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const sessionId = sid('11111111-1111-4111-8111-111111111111')

describe('Aktivierung je Umgebung', () => {
  it('ist ohne Eintrag aus, gilt nur für die aktivierte Umgebung und lässt ungültige Einträge aus', () => {
    const { appData, files } = memoryAppData({ [APP_FILES.interactionSettings]: { '/kaputt': { enabled: 'ja' } } })
    const settings = createInteractionSettings(interactionProfileOf(appData, { error: vi.fn() }, 'posix').settings)
    expect(settings.enabled('/test')).toBe(false)
    settings.setEnabled('/test', true)
    expect(settings.enabled('/test')).toBe(true)
    expect(settings.enabled('/test/unter')).toBe(false)
    expect(settings.enabled('/anders')).toBe(false)
    expect(settings.enabled('/kaputt')).toBe(false)
    settings.setEnabled('/test', false)
    expect(settings.enabled('/test')).toBe(false)
    expect(files.get(APP_FILES.interactionSettings)).toEqual({ '/kaputt': { enabled: 'ja' } })
  })
})

interface LaunchOptions {
  server?: boolean
  places?: RunPlaces
  platform?: PathPlatform
  /** Die aktivierten Umgebungen; ohne Angabe jede. */
  enabledPaths?: readonly string[]
  /** Der Skill (Ticket 14); ohne Angabe nicht gefragt. */
  skill?: () => boolean
}

function launchWith(enabled: boolean, options: LaunchOptions = {}) {
  const { server = true, places = { environments: [at('/test')], rootsOf: () => [] }, platform = 'posix' } = options
  const host = fakeLocalToolHost()
  if (!server) host.server = undefined
  let tokens = 0
  const gateway = createInteractionGateway({
    now: () => 0,
    token: () => `token-${++tokens}`,
    platform,
    canonical: async (path: string) => path,
    controller: createBookController({ now: () => 0, newId: vi.fn(), newEventId: vi.fn() })
  })
  const listen = vi.spyOn(host, 'listen')
  const issue = vi.spyOn(gateway, 'issue')
  const log = { error: vi.fn() }
  const launch = createInteractionLaunch({
    environmentOf: (cwd) => environmentOfRun(cwd, places, platform),
    enabled: (path) => enabled && (options.enabledPaths?.includes(path) ?? true),
    ...(options.skill && { skill: options.skill }),
    host,
    gateway,
    principal: 'claude',
    sessionFiles: interactionProfileOf(memoryAppData().appData).sessions,
    log
  })
  return { host, launch, listen, issue, log }
}

describe('Vorbereitung eines Laufs', () => {
  const run = { cwd: at('/test'), sessionId, runId: 'Lauf_1' }

  it('nicht aktiviert: kein Server, keine Pipe, keine Datei', async () => {
    const { host, launch, listen } = launchWith(false)
    expect(await launch.prepare(run)).toBeUndefined()
    expect(listen).not.toHaveBeenCalled()
    expect(host.configs.size).toBe(0)
  })

  it('Build ohne MCP-Prozess: aus, auch wenn aktiviert', async () => {
    const { host, launch, listen } = launchWith(true, { server: false })
    expect(await launch.prepare(run)).toBeUndefined()
    expect(listen).not.toHaveBeenCalled()
    expect(host.configs.size).toBe(0)
  })

  it('aktiviert: genau dieser Server mit eigenem Token je Lauf, auch bei gleicher Lauf-ID, ohne Datei; nach dem Lauf entzogen', async () => {
    const { host, launch, listen } = launchWith(true)
    const first = await launch.prepare(run)
    const second = await launch.prepare({ ...run, runId: 'Lauf_1' })
    expect(listen).toHaveBeenCalledOnce()
    // Der Eintrag geht als `mcp_set_servers` über stdin an den Lauf (Ticket 05); eine Datei liest kein Lauf (B22).
    expect(Object.keys(first!.servers)).toEqual([INTERACTIONS_SERVER])
    const token = first!.servers[INTERACTIONS_SERVER]!.env[INTERACTIONS_TOKEN_VARIABLE]
    expect(token).toBe('token-1')
    expect(second!.servers[INTERACTIONS_SERVER]!.env[INTERACTIONS_TOKEN_VARIABLE]).toBe('token-2')
    expect(host.configs.size).toBe(0)
    const pipe = host.connect()
    await first?.release()
    const redeemed = await pipe.send({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/test' })
    expect(redeemed).toEqual({ id: 1, reason: 'unauthorized' })
    await second?.release()
    launch.dispose()
  })
})

describe('Skill minimap-interactions (Ticket 14)', () => {
  const run = { cwd: at('/test'), sessionId, runId: 'Lauf_1' }
  const envOf = (prepared: PreparedInteractions | undefined) => prepared!.servers[INTERACTIONS_SERVER]!.env

  it('steht eingeschaltet nur in der Umgebung des MCP-Prozesses; ausgeschaltet fehlt er im nächsten Lauf', async () => {
    let skill = true
    const { host, launch } = launchWith(true, { skill: () => skill })
    const on = await launch.prepare(run)
    expect(envOf(on)[INTERACTIONS_SKILL_VARIABLE]).toBe('1')
    skill = false
    const off = await launch.prepare({ ...run, runId: 'Lauf_2' })
    expect(envOf(off)).not.toHaveProperty(INTERACTIONS_SKILL_VARIABLE)
    // Deaktivierung lässt nichts zurück: keine Datei, und der Start bekommt nie Hooks oder Settings.
    await on?.release()
    await off?.release()
    expect(host.configs.size).toBe(0)
    launch.dispose()
  })

  it('ohne Einstellung aus', async () => {
    const { launch } = launchWith(true)
    expect(envOf(await launch.prepare(run))).not.toHaveProperty(INTERACTIONS_SKILL_VARIABLE)
    launch.dispose()
  })
})

describe('Umgebung eines Laufs', () => {
  const places: RunPlaces = {
    environments: [at('/projekt'), at('/projekt/innen')],
    rootsOf: (path) => (path === '/projekt' ? ['/baeume/projekt-feature'] : [])
  }

  it('ein Lauf im Worktree bekommt den Server unter dem Pfad der Umgebung, Pakete relativ zu seinem Ordner', async () => {
    const { launch, issue } = launchWith(true, { places, enabledPaths: ['/projekt'] })
    expect(await launch.prepare({ cwd: at('/baeume/projekt-feature/app'), sessionId, runId: 'L1' })).toBeDefined()
    expect(issue).toHaveBeenCalledWith(
      expect.objectContaining({ environmentId: '/projekt', root: '/baeume/projekt-feature/app' })
    )
    launch.dispose()
  })

  it('ein Unterordner gehört zur Umgebung mit dem nächsten Ordner', async () => {
    const { launch, issue } = launchWith(true, { places })
    await launch.prepare({ cwd: at('/projekt/innen/src'), sessionId, runId: 'L1' })
    await launch.prepare({ cwd: at('/projekt/src'), sessionId, runId: 'L2' })
    expect(issue.mock.calls.map(([grant]) => grant.environmentId)).toEqual(['/projekt/innen', '/projekt'])
    launch.dispose()
  })

  it('eine andere Schreibung desselben Ordners ergibt denselben Schlüssel', async () => {
    const windows: RunPlaces = { environments: [at('C:\\Projekte\\App')], rootsOf: () => [] }
    const { launch, issue } = launchWith(true, { places: windows, platform: 'win32' })
    await launch.prepare({ cwd: at('c:/projekte/app/'), sessionId, runId: 'L1' })
    expect(issue.mock.calls[0]?.[0].environmentId).toBe('C:\\Projekte\\App')
    launch.dispose()
  })

  it('ein Lauf, der seinen Aufrufer nennt (Codex, Ticket 41), bekommt den Grant unter diesem Namen', async () => {
    const { launch, issue } = launchWith(true, { places })
    await launch.prepare({ cwd: at('/projekt/src'), sessionId, runId: 'L1', principal: 'codex' })
    await launch.prepare({ cwd: at('/projekt/src'), sessionId, runId: 'L2' })
    expect(issue.mock.calls.map(([grant]) => grant.principal)).toEqual(['codex', 'claude'])
    launch.dispose()
  })

  it('außerhalb jeder Umgebung oder in einer nicht aktivierten: kein Server', async () => {
    const { launch, issue } = launchWith(true, { places, enabledPaths: ['/projekt/innen'] })
    expect(await launch.prepare({ cwd: at('/anders'), sessionId, runId: 'L1' })).toBeUndefined()
    expect(await launch.prepare({ cwd: at('/projekt/src'), sessionId, runId: 'L2' })).toBeUndefined()
    expect(issue).not.toHaveBeenCalled()
    launch.dispose()
  })
})

describe('Pipe und Reste', () => {
  const run = { cwd: at('/test'), sessionId, runId: 'Lauf_1' }

  it('eine gescheiterte Pipe steht im Protokoll, der nächste Lauf versucht es wieder', async () => {
    const { launch, listen, log } = launchWith(true)
    listen.mockResolvedValueOnce({ reason: 'failed' })
    expect(await launch.prepare(run)).toBeUndefined()
    expect(log.error).toHaveBeenCalledWith('Pipe des Servers minimap-interactions öffnen', 'failed')
    expect(await launch.prepare(run)).toBeDefined()
    expect(listen).toHaveBeenCalledTimes(2)
    launch.dispose()
  })

  it('ein Fehler beim Vorbereiten steht im Protokoll, der Lauf startet ohne Server', async () => {
    const { launch, issue, log } = launchWith(true)
    issue.mockImplementationOnce(() => {
      throw new Error('voll')
    })
    expect(await launch.prepare(run)).toBeUndefined()
    expect(log.error).toHaveBeenCalledWith('Lauf für minimap-interactions vorbereiten', expect.any(Error))
    launch.dispose()
  })

  it('Dateien der Läufe früherer Fassungen verschwinden beim Start, die der Sessions aus claude --bg bleiben', async () => {
    const host = fakeLocalToolHost()
    host.configs.set('interactions-g7', 'altes Token')
    host.configs.set('session-1', 'Session')
    const gateway = createInteractionGateway({
      now: () => 0,
      token: () => 'neu',
      platform: 'posix',
      canonical: async (path: string) => path,
      controller: createBookController({ now: () => 0, newId: vi.fn(), newEventId: vi.fn() })
    })
    const launch = createInteractionLaunch({
      environmentOf: () => at('/test'),
      enabled: () => true,
      host,
      gateway,
      principal: 'claude',
      sessionFiles: interactionProfileOf(memoryAppData().appData).sessions,
      log: { error: vi.fn() }
    })
    await launch.prepare(run)
    expect([...host.configs.keys()]).toEqual(['session-1'])
    launch.dispose()
  })

  it('ein neu gestarteter MCP-Prozess desselben Laufs bekommt unavailable, ein fremdes Token unauthorized', async () => {
    const { launch, host } = launchWith(true)
    const prepared = await launch.prepare(run)
    const token = prepared?.servers[INTERACTIONS_SERVER]?.env[INTERACTIONS_TOKEN_VARIABLE]
    const first = host.connect()
    expect(await first.send({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/test' })).toEqual({
      id: 1,
      value: { bound: true }
    })
    first.close()
    const again = host.connect()
    expect(await again.send({ id: 1, op: 'redeem', token, pid: 3, ppid: 2, cwd: '/test' })).toEqual({
      id: 1,
      reason: 'unavailable'
    })
    expect(await host.connect().send({ id: 1, op: 'redeem', token: 'falsch', pid: 3, ppid: 2, cwd: '/test' })).toEqual({
      id: 1,
      reason: 'unauthorized'
    })
    await prepared?.release()
    expect(await host.connect().send({ id: 1, op: 'redeem', token, pid: 3, ppid: 2, cwd: '/test' })).toEqual({
      id: 1,
      reason: 'unauthorized'
    })
    launch.dispose()
  })
})

describe('Rückmeldung des Laufs (Ticket 10)', () => {
  const run = { cwd: at('/test'), sessionId, runId: 'Lauf_1' }

  it.each(['missing', 'refused'] as const)('%s: steht im Protokoll, das Token endet sofort', async (outcome) => {
    const { host, launch, log } = launchWith(true)
    const prepared = await launch.prepare(run)
    const pipe = host.connect()
    prepared?.report?.(outcome)
    expect(log.error).toHaveBeenCalledExactlyOnceWith('Lauf ohne Server minimap-interactions', outcome)
    const redeemed = await pipe.send({ id: 1, op: 'redeem', token: 'token-1', pid: 1, ppid: 2, cwd: '/test' })
    expect(redeemed).toEqual({ id: 1, reason: 'unauthorized' })
    await prepared?.release()
    launch.dispose()
  })

  it('connected: nichts im Protokoll, das Token gilt weiter', async () => {
    const { host, launch, log } = launchWith(true)
    const prepared = await launch.prepare(run)
    const pipe = host.connect()
    prepared?.report?.('connected')
    expect(log.error).not.toHaveBeenCalled()
    const redeemed = await pipe.send({ id: 1, op: 'redeem', token: 'token-1', pid: 1, ppid: 2, cwd: '/test' })
    expect(redeemed).not.toEqual({ id: 1, reason: 'unauthorized' })
    await prepared?.release()
    launch.dispose()
  })
})
