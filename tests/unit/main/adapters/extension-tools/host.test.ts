/**
 * Der Befehl, mit dem `claude` die MCP-Prozesse startet (Spec-Review P1-9): Auch im ausgelieferten Paket, dessen Fuse
 * `runAsNode` aus ist, startet das Programm der App mit dem Startschalter selbst als stdio-Server. Kein
 * `ELECTRON_RUN_AS_NODE`, kein Skript außerhalb des Pakets; Start weiter über `--mcp-config` und `--strict-mcp-config`.
 */
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionToolsHost } from '@src/main/adapters/extension-tools/host'
import { studioToolHost } from '@src/main/adapters/studio-tool/host'
import { newSessionArguments } from '@src/shared/claude/claude-cli'
import { EXTENSION_ALLOWED_TOOLS, extensionToolsMcpConfig } from '@src/shared/extension-tools/tools'

const folder = absolutePath(join('/daten', 'extension-tools'))
const options = {
  folder,
  system: 'darwin',
  execPath: '/Applications/Minimap.app/Contents/MacOS/Minimap',
  entry: '/repo/out/main/index.js',
  template: '/Applications/Minimap.app/Contents/Resources/app.asar/packages/extension-api/template'
}

describe('Befehl der MCP-Prozesse im Paket (Spec-Review P1-9)', () => {
  it('„extensions“ im Paket: das Programm der App mit Startschalter, ohne ELECTRON_RUN_AS_NODE', () => {
    const host = extensionToolsHost({ ...options, packaged: true })
    const config = JSON.parse(extensionToolsMcpConfig(host.server!, '/projekt/.minimap/extensions/zaehler', '/g.json'))
    expect(config.mcpServers.extensions).toEqual({
      type: 'stdio',
      command: options.execPath,
      args: ['--minimap-mcp-server=extensions', `--user-data-dir=${join(folder, 'server')}`],
      env: {
        MINIMAP_EXTENSION_TEMPLATE: options.template,
        MINIMAP_EXTENSION_FOLDER: '/projekt/.minimap/extensions/zaehler',
        MINIMAP_EXTENSION_GRANT: '/g.json'
      }
    })
    // Die Schalter stehen im Aufrufkatalog (`claude.background`, cli-aufrufe/03).
    const toolConfigs = [
      { server: 'extensions' as const, config: '/c.json', allowedTools: [...EXTENSION_ALLOWED_TOOLS] }
    ]
    expect(newSessionArguments({ folder: '', toolConfigs }).slice(0, 4)).toEqual([
      '--bg',
      '--mcp-config',
      '/c.json',
      '--strict-mcp-config'
    ])
  })

  it('beim Entwickeln derselbe Weg, mit dem Hauptbündel vorne', () => {
    const host = extensionToolsHost({ ...options, packaged: false })
    expect(host.server?.args).toEqual([
      options.entry,
      '--minimap-mcp-server=extensions',
      `--user-data-dir=${join(folder, 'server')}`
    ])
    expect(host.server?.env).not.toHaveProperty('ELECTRON_RUN_AS_NODE')
  })

  it('„studio“ im Paket über denselben Schalter, mit eigenem Profil', () => {
    const studio = absolutePath(join('/daten', 'studio-tool'))
    const host = studioToolHost({ ...options, folder: studio, packaged: true })
    expect(host.server).toEqual({
      command: options.execPath,
      args: ['--minimap-mcp-server=studio', `--user-data-dir=${join(studio, 'server')}`],
      env: {}
    })
  })
})
