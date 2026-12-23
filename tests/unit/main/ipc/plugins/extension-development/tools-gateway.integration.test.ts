import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Werkzeuge „extensions“ im Zusammenbau (erweiterungen/17, Abnahme 5; erweiterungen/32): echter Adapter mit Pipe und
 * Dateien unter den Nutzerdaten, das Gateway der Erweiterungs-Entwicklung mit den Regeln des Kerns und der echte
 * MCP-Server mit der Umgebung aus der Datei für `--mcp-config`. Status und Neuladen gehen über das Gateway an den Kern;
 * abgeschaltet heißt es `switched-off`, beendet `app-not-running`.
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionToolsHost } from '@src/main/adapters/extension-tools/host'
import { createExtensionToolAnswers } from '@src/main/ipc/plugins/extension-tool-answers'
import { createToolsGateway } from '@src/main/ipc/plugins/extension-development/tools-gateway'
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

function gateway(development: string | undefined, quitting = false) {
  const refresh = vi.fn(async () => {})
  const answers = createExtensionToolAnswers({
    userFolder: absolutePath(join(root, 'nutzerdaten', 'extensions')),
    extensions: {
      list: async () => [{ id: 'zaehler', place: 'folder', state: { kind: 'untrusted', change: 'new' } }],
      readyManifests: () => []
    },
    supervisor: { failures: () => new Map(), refresh, forget: () => {} },
    developmentFolder: () => (development === undefined ? undefined : absolutePath(development)),
    platform: process.platform === 'win32' ? 'win32' : 'posix'
  })
  const tools = createToolsGateway({
    host: extensionToolsHost({
      folder: absolutePath(join(root, 'nutzerdaten', 'extension-tools')),
      packaged: false,
      system: process.platform,
      execPath: process.execPath,
      entry: 'index.js',
      template
    }),
    extensionProfile: jsonExtensions(memoryAppData().appData, { error: () => {} }),
    answers,
    quitting: () => quitting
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
    await tools.close()
  })

  it('außerhalb des Entwicklungsordners wirken sie nicht', async () => {
    const { tools, refresh, started } = gateway(undefined)
    const mcp = await started()
    expect(await mcp.call('extension_status')).toEqual({ refused: 'refused: not-development-folder' })
    expect(await mcp.call('reload_extension')).toEqual({ refused: 'refused: not-development-folder' })
    expect(refresh).not.toHaveBeenCalled()
    await mcp.end()
    await tools.close()
  })

  it('abgeschaltet, während die App läuft, sagen sie switched-off (erweiterungen/32)', async () => {
    const { tools, started } = gateway(join(environment, '.minimap', 'extensions', 'zaehler'))
    const mcp = await started()
    await tools.close()
    expect(await mcp.call('extension_status')).toEqual({ refused: 'refused: switched-off' })
    expect(await mcp.call('reload_extension')).toEqual({ refused: 'refused: switched-off' })
    await mcp.end()
  })

  it('endet das Gateway mit der App, sagen sie app-not-running', async () => {
    const { tools, started } = gateway(join(environment, '.minimap', 'extensions', 'zaehler'), true)
    const mcp = await started()
    await tools.close()
    await vi.waitFor(async () =>
      expect(await mcp.call('extension_status')).toEqual({ refused: 'refused: app-not-running' })
    )
    await mcp.end()
  })
})
