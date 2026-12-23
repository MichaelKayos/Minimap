/**
 * Dateien für Sessions aus `claude --bg` mit `minimap-interactions` (Q96): Eine Session behält den Pfad aus
 * `--mcp-config` in ihren Startoptionen. Die Datei darf darum nie verschwinden, solange eine Session sie nennen könnte,
 * auch nach einem unklaren Start; sonst endet die Session beim Wecken.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath as at } from '@src/shared/brands'
import {
  createBookController,
  createInteractionGateway,
  createInteractionLaunch,
  disarmInteractionSession
} from '@src/main/interaction-mcp'
import { sid } from '@tests/fakes/session-id'
import { memoryAppData } from '../../../fakes/app-data'
import { fakeLocalToolHost } from '../../../fakes/local-tool-host'
import { sessionA } from './harness'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const NO_SERVER = { mcpServers: {} }

function world(enabled: () => boolean = () => true) {
  const host = fakeLocalToolHost()
  const gateway = createInteractionGateway({
    now: () => 0,
    token: () => 'token-1',
    platform: 'posix',
    canonical: async (path: string) => path,
    controller: createBookController({ now: () => 0, newId: vi.fn(), newEventId: vi.fn() })
  })
  const revoke = vi.spyOn(gateway, 'revoke')
  const { appData } = memoryAppData()
  const launch = createInteractionLaunch({
    environmentOf: () => at('/projekt'),
    enabled,
    host,
    gateway,
    principal: 'claude',
    sessionFiles: interactionProfileOf(appData).sessions,
    log: { error: vi.fn() }
  })
  const keyOf = () => [...host.configs.keys()].find((key) => key.startsWith('session-'))!
  const contentOf = (key: string) => JSON.parse(host.configs.get(key) ?? 'null') as unknown
  return { host, gateway, revoke, appData, launch, keyOf, contentOf }
}

describe('Abbruch eines Starts (R1)', () => {
  it('lässt die Datei stehen, aber ohne Server, und widerruft den Grant', async () => {
    const { host, revoke, launch, keyOf, contentOf } = world()
    const started = await launch.sessions.start(at('/projekt'))
    expect(started).toBeDefined()
    const key = keyOf()
    started!.cancel()
    await vi.waitFor(() => expect(contentOf(key)).toEqual(NO_SERVER))
    expect(host.removed).not.toContain(key)
    expect(revoke).toHaveBeenCalledOnce()
    launch.dispose()
  })
})

describe('Wecken einer Session mit Datei (R5)', () => {
  /** Eine gebundene Session mit Datei; danach `launch` ab, wie wenn die Erweiterung aus ist. */
  async function boundSession() {
    const one = world()
    const started = await one.launch.sessions.start(at('/projekt'))
    started!.bind(sessionA)
    const key = one.keyOf()
    one.launch.dispose()
    return { ...one, key }
  }

  it('Erweiterung aus: Der Kern schreibt vor dem Wecken die Datei ohne Server, kein altes Token bleibt', async () => {
    const { host, appData, key, contentOf } = await boundSession()
    expect(JSON.stringify(contentOf(key))).toContain('token-1')
    await disarmInteractionSession({
      host,
      sessionFiles: interactionProfileOf(appData).sessions,
      log: { error: vi.fn() }
    })(sessionA)
    expect(contentOf(key)).toEqual(NO_SERVER)
  })

  it('Erweiterung aus und Datei gelöscht: Sie entsteht neu, ohne Server, damit das Fortsetzen nicht scheitert', async () => {
    const { host, appData, key, contentOf } = await boundSession()
    host.configs.delete(key)
    await disarmInteractionSession({
      host,
      sessionFiles: interactionProfileOf(appData).sessions,
      log: { error: vi.fn() }
    })(sessionA)
    expect(contentOf(key)).toEqual(NO_SERVER)
  })

  it('eine Session ohne Datei bleibt unberührt', async () => {
    const { host, appData } = await boundSession()
    const writeConfig = vi.spyOn(host, 'writeConfig')
    await disarmInteractionSession({
      host,
      sessionFiles: interactionProfileOf(appData).sessions,
      log: { error: vi.fn() }
    })(sid('ohne-datei'))
    expect(writeConfig).not.toHaveBeenCalled()
  })

  it('Erweiterung an, Umgebung aus: Das Wecken schreibt die Datei ohne Server und widerruft den Grant', async () => {
    let on = true
    const one = world(() => on)
    const started = await one.launch.sessions.start(at('/projekt'))
    started!.bind(sessionA)
    const key = one.keyOf()
    on = false
    await one.launch.sessions.wake(sessionA)
    expect(one.contentOf(key)).toEqual(NO_SERVER)
    expect(one.revoke).toHaveBeenCalledOnce()
    one.launch.dispose()
  })

  it('Erweiterung an, Datei gelöscht: Das Wecken legt sie mit neuem Token wieder an', async () => {
    const one = world()
    const started = await one.launch.sessions.start(at('/projekt'))
    started!.bind(sessionA)
    const key = one.keyOf()
    one.host.configs.delete(key)
    await one.launch.sessions.wake(sessionA)
    expect(JSON.stringify(one.contentOf(key))).toContain('minimap-interactions')
    one.launch.dispose()
  })
})
