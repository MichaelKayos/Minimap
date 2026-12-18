/**
 * Werkzeuge „extensions“ im Zusammenbau (erweiterungen/17, Abnahme 5): echter Adapter mit Pipe und Dateien unter den
 * Nutzerdaten, das Gateway des Kerns und der echte MCP-Server mit der Umgebung aus der Datei für `--mcp-config`.
 * Status und Neuladen gehen über das Gateway an den Kern.
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionToolsHost } from '@src/main/adapters/extension-tools/host'
import { createExtensionTools } from '@src/main/ipc/plugins/extension-tools'
import { memoryAppData } from '@tests/fakes/app-data'
import { extensionToolsServer as server } from '@tests/support/extension-tools-server'

const template = resolve('packages/extension-api/template')

let root: string
let environment: string

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-ext-gateway-')))
  environment = join(root, 'projekt')
  mkdirSync(environment, { recursive: true })
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function gateway(development: string | undefined) {
  const refresh = vi.fn(async () => {})
  const tools = createExtensionTools({
    host: extensionToolsHost({
      folder: absolutePath(join(root, 'nutzerdaten', 'extension-tools')),
      packaged: false,
      system: process.platform,
      execPath: process.execPath,
      entry: 'index.js',
      template
    }),
    appData: memoryAppData().appData,
    userFolder: absolutePath(join(root, 'nutzerdaten', 'extensions')),
    extensions: {
      list: async () => [{ id: 'zaehler', place: 'folder', state: { kind: 'untrusted', change: 'new' } }],
      readyManifests: () => []
    },
    supervisor: { failures: () => new Map(), refresh, forget: () => {} },
    developmentFolder: () => (development === undefined ? undefined : absolutePath(development)),
    platform: process.platform === 'win32' ? 'win32' : 'posix'
  })
  /** Der Server mit der Umgebung, die die App in die Datei für `--mcp-config` schrieb. */
  const started = async () => {
    const made = await tools.start(absolutePath(environment), { id: 'zaehler', place: 'folder' })
    const config = JSON.parse(readFileSync(made!.config, 'utf8')) as {
      mcpServers: { extensions: { env: Record<string, string> } }
    }
    return server(config.mcpServers.extensions.env)
  }
  return { tools, refresh, started }
}

describe('Werkzeuge „extensions“ über das Gateway (erweiterungen/17)', () => {
  it('Status und Neuladen gehen an den Kern; der Status steht als Wort', async () => {
    const { tools, refresh, started } = gateway(join(environment, '.minimap', 'extensions', 'zaehler'))
    const mcp = await started()
    const status = { id: 'zaehler', place: 'folder', state: { kind: 'untrusted', change: 'new' } }
    expect(await mcp.call('extension_status')).toEqual(status)
    expect(await mcp.call('reload_extension')).toEqual(status)
    expect(refresh).toHaveBeenCalledOnce()
    await mcp.end()
    tools.dispose()
  })

  it('außerhalb des Entwicklungsordners wirken sie nicht', async () => {
    const { tools, refresh, started } = gateway(undefined)
    const mcp = await started()
    expect(await mcp.call('extension_status')).toEqual({ refused: 'refused: not-development-folder' })
    expect(await mcp.call('reload_extension')).toEqual({ refused: 'refused: not-development-folder' })
    expect(refresh).not.toHaveBeenCalled()
    await mcp.end()
    tools.dispose()
  })

  it('endet das Gateway (App beendet), sagen sie app-not-running', async () => {
    const { tools, started } = gateway(join(environment, '.minimap', 'extensions', 'zaehler'))
    const mcp = await started()
    tools.dispose()
    await vi.waitFor(async () =>
      expect(await mcp.call('extension_status')).toEqual({ refused: 'refused: app-not-running' })
    )
    await mcp.end()
  })
})
