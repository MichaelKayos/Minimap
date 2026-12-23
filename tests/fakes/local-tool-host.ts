/**
 * Ersatz für den Port `LocalToolHost` (design-studio/24): Konfigurationsdateien
 * im Speicher, eine Pipe ohne Prozess. `connect()` gibt eine Verbindung, wie sie
 * der MCP-Prozess bekäme; `send` schickt ihr eine Nachricht.
 */
import { absolutePath } from '@src/shared/brands'
import type { StudioServerCommand } from '@src/shared/studio/studio-tool'
import type { StudioPipePeer, LocalToolHost } from '@src/main/ports/studio-tool'

export interface FakeLocalToolHost extends LocalToolHost {
  configs: Map<string, string>
  removed: string[]
  /** Eine neue Verbindung an der Pipe; `undefined`, solange niemand lauscht. */
  connect(): { send(message: object): Promise<object>; close(): void }
  /** Das Token, das gerade in der Datei `key` steht. */
  tokenOf(key: string): string | undefined
}

export function fakeLocalToolHost(server: StudioServerCommand | undefined = fakeServer): FakeLocalToolHost {
  const configs = new Map<string, string>()
  const removed: string[] = []
  let accept: (() => StudioPipePeer) | undefined
  return {
    server,
    configs,
    removed,
    async listen(next) {
      accept = next
      return {
        address: 'fake-pipe',
        dispose: () => {
          accept = undefined
        }
      }
    },
    async writeConfig(key, text) {
      configs.set(key, text)
      return absolutePath(`/daten/studio-tool/${key}.json`)
    },
    async removeConfig(key) {
      configs.delete(key)
      removed.push(key)
    },
    async clearConfigs(prefix = '') {
      const stale = [...configs.keys()].filter((key) => key.startsWith(prefix))
      removed.push(...stale)
      for (const key of stale) configs.delete(key)
    },
    connect() {
      if (!accept) throw new Error('Niemand lauscht an der Pipe')
      const peer = accept()
      return { send: (message) => peer.receive(message), close: () => peer.closed() }
    },
    tokenOf(key) {
      const text = configs.get(key)
      if (text === undefined) return undefined
      const config = JSON.parse(text) as { mcpServers: { studio: { env: Record<string, string> } } }
      return config.mcpServers.studio.env['MINIMAP_STUDIO_TOKEN']
    }
  }
}

const fakeServer: StudioServerCommand = { command: 'minimap', args: ['--minimap-mcp-server=studio'], env: {} }
