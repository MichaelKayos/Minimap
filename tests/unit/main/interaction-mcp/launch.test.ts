/**
 * Aktivierung und Vorbereitung eines Laufs (agent-driven-interactions/02, Q75):
 * aus ohne Eintrag, nur die ausdrücklich aktivierte Umgebung bekommt den
 * Server, nie ein Build ohne MCP-Prozess (`server` fehlt); Token je Lauf in einer
 * eigenen Datei, die mit dem Ende des Laufs verschwindet.
 */
import { describe, expect, it, vi } from 'vitest'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath as at } from '@src/shared/brands'
import { INTERACTIONS_SERVER, INTERACTIONS_TOKEN_VARIABLE } from '@src/shared/interactions/mcp'
import {
  createBookController,
  createInteractionGateway,
  createInteractionLaunch,
  createInteractionSettings,
  environmentOfRun,
  type RunPlaces
} from '@src/main/interaction-mcp'
import type { PathPlatform } from '@src/shared/path-containment'
import { memoryAppData } from '../../../fakes/app-data'
import { fakeLocalToolHost } from '../../../fakes/local-tool-host'
import { sid } from '../../../fakes/session-id'

const sessionId = sid('11111111-1111-4111-8111-111111111111')

describe('Aktivierung je Umgebung', () => {
  it('ist ohne Eintrag aus, gilt nur für die aktivierte Umgebung und lässt ungültige Einträge aus', () => {
    const { appData, files } = memoryAppData({ [APP_FILES.interactionSettings]: { '/kaputt': { enabled: 'ja' } } })
    const settings = createInteractionSettings(appData, { error: vi.fn() }, 'posix')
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
    host,
    gateway,
    principal: 'claude',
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

  it('aktiviert: genau dieser Server mit eigenem Token und eigener Datei je Lauf, auch bei gleicher Lauf-ID; nach dem Lauf entzogen und gelöscht', async () => {
    const { host, launch, listen } = launchWith(true)
    const first = await launch.prepare(run)
    const second = await launch.prepare({ ...run, runId: 'Lauf_1' })
    expect(first?.configPath).toBe('/daten/studio-tool/interactions-g1.json')
    expect(listen).toHaveBeenCalledOnce()
    const config = JSON.parse(host.configs.get('interactions-g1')!) as {
      mcpServers: Record<string, { env: Record<string, string> }>
    }
    expect(Object.keys(config.mcpServers)).toEqual([INTERACTIONS_SERVER])
    const token = config.mcpServers[INTERACTIONS_SERVER]!.env[INTERACTIONS_TOKEN_VARIABLE]
    expect(token).toBe('token-1')
    const pipe = host.connect()
    await first?.release()
    expect(host.configs.has('interactions-g1')).toBe(false)
    expect(host.configs.has('interactions-g2')).toBe(true)
    const redeemed = await pipe.send({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/test' })
    expect(redeemed).toEqual({ id: 1, reason: 'unauthorized' })
    await second?.release()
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
    const { launch, host, log } = launchWith(true)
    vi.spyOn(host, 'writeConfig').mockRejectedValueOnce(new Error('voll'))
    expect(await launch.prepare(run)).toBeUndefined()
    expect(log.error).toHaveBeenCalledWith('Lauf für minimap-interactions vorbereiten', expect.any(Error))
    launch.dispose()
  })

  it('Dateien eines früheren Programmlaufs verschwinden vor der ersten neuen', async () => {
    const host = fakeLocalToolHost()
    host.configs.set('interactions-g7', 'altes Token')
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
      log: { error: vi.fn() }
    })
    await launch.prepare(run)
    expect([...host.configs.keys()]).toEqual(['interactions-g1'])
    launch.dispose()
  })

  it('ein neu gestarteter MCP-Prozess desselben Laufs bekommt unavailable, ein fremdes Token unauthorized', async () => {
    const { launch, host } = launchWith(true)
    const prepared = await launch.prepare(run)
    const config = JSON.parse(host.configs.get('interactions-g1')!) as {
      mcpServers: Record<string, { env: Record<string, string> }>
    }
    const token = config.mcpServers[INTERACTIONS_SERVER]!.env[INTERACTIONS_TOKEN_VARIABLE]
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
