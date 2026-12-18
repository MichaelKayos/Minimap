/**
 * Die Werkzeuge „extensions“ am MCP-Endpunkt aus Sicht des Kerns (mcp-server/04, Q18, erweiterungen Q36): Über HTTP
 * gibt es keinen Grant. Die eine Erweiterung ist die, deren Ordner der Nutzer als Entwicklungsordner gewählt hat,
 * und nur, wenn sie zu der Umgebung aus der Kopfzeile gehört (oder in den Nutzerdaten liegt). Status und Neuladen
 * fragen Liste und Aufsicht direkt, ohne Pipe.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { UserExtension } from '@src/shared/extension-api/discover'
import { createExtensionTools } from '@src/main/ipc/plugins/extension-tools'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'

const environment = absolutePath('/projekt')

function setup(development: AbsolutePath | undefined | (() => AbsolutePath | undefined), listed: UserExtension[] = []) {
  const host = fakeLocalToolHost()
  const list = vi.fn(async (_environment?: AbsolutePath) => listed)
  const refresh = vi.fn(async () => {})
  const reloaded = vi.fn()
  const tools = createExtensionTools({
    host,
    appData: memoryAppData().appData,
    userFolder: absolutePath('/daten/extensions'),
    extensions: { list, readyManifests: () => [] },
    supervisor: { failures: () => new Map(), refresh, forget: vi.fn() },
    developmentFolder: typeof development === 'function' ? development : () => development,
    reloaded,
    platform: 'posix'
  })
  return { tools, host, list, refresh, reloaded }
}

describe('Die eine Erweiterung über den MCP-Endpunkt (mcp-server/04)', () => {
  it('ist die im Entwicklungsordner unter .minimap/extensions/ der Umgebung', () => {
    const { tools } = setup(absolutePath('/projekt/.minimap/extensions/zaehler'))
    expect(tools.atEndpoint(environment)).toMatchObject({ folder: '/projekt/.minimap/extensions/zaehler' })
  })

  it('oder in den Nutzerdaten', () => {
    const { tools } = setup(absolutePath('/daten/extensions/zaehler'))
    expect(tools.atEndpoint(environment)).toMatchObject({ folder: '/daten/extensions/zaehler' })
  })

  it.each([
    ['ohne Entwicklungsordner', undefined],
    ['mit dem Ordner einer anderen Umgebung', absolutePath('/anderes/.minimap/extensions/zaehler')],
    ['mit dem Ordner der Umgebung selbst', environment],
    ['mit dem Ordner aller Erweiterungen', absolutePath('/projekt/.minimap/extensions')],
    ['mit einem Namen, der keine Kennung ist', absolutePath('/projekt/.minimap/extensions/Nicht Gut')]
  ])('gibt es nicht %s', (_, development) => {
    const { tools } = setup(development)
    expect(tools.atEndpoint(environment)).toEqual({ reason: 'not-development-folder' })
  })

  it('Status fragt die Liste der Umgebung direkt, ohne Pipe und ohne Grant', async () => {
    const { tools, host, list } = setup(absolutePath('/projekt/.minimap/extensions/zaehler'), [
      { id: 'zaehler', place: 'folder', state: { kind: 'ready' } }
    ])
    const target = tools.atEndpoint(environment)
    if ('reason' in target) throw new Error(target.reason)
    expect(await target.ask('status')).toEqual({
      ok: true,
      result: { id: 'zaehler', place: 'folder', state: { kind: 'ready' } }
    })
    expect(list).toHaveBeenCalledWith(environment, { remember: false })
    expect(host.configs.size).toBe(0)
  })

  it('Neuladen gleicht ab und sagt es den Fenstern; gilt der Ordner nicht mehr, nicht', async () => {
    let development: AbsolutePath | undefined = absolutePath('/projekt/.minimap/extensions/zaehler')
    const { tools, refresh, reloaded } = setup(
      () => development,
      [{ id: 'zaehler', place: 'folder', state: { kind: 'ready' } }]
    )
    const target = tools.atEndpoint(environment)
    if ('reason' in target) throw new Error(target.reason)
    expect(await target.ask('reload')).toMatchObject({ ok: true })
    expect(reloaded).toHaveBeenCalledWith('zaehler')
    development = undefined
    expect(await target.ask('reload')).toEqual({ reason: 'not-development-folder' })
    expect(refresh).toHaveBeenCalledOnce()
  })
})
