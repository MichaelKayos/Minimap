/**
 * Ersatz für den Port „MCP-Endpunkt“ (`src/main/ports/mcp-endpoint.ts`): ein HTTP-Host, der nur zählt und die
 * Handler behält, und eine Token-Datei im Speicher.
 */
import type {
  McpBindReason,
  McpHttpHandlers,
  McpHttpHost,
  McpListening,
  McpTokenFile,
  McpToolServer
} from '../../src/main/ports/mcp-endpoint'
import type { McpServerName } from '../../src/shared/mcp/endpoint'

export interface FakeMcpHttpHost extends McpHttpHost {
  /** Jeder Aufruf von `listen` mit seinem Port. */
  readonly listens: number[]
  /** Die Handler des letzten `listen`. */
  handlers(): McpHttpHandlers | undefined
  /** Wie oft getrennt wurde, und für welchen Server (`all`: alle). */
  readonly disconnects: (McpServerName | 'all')[]
  readonly closes: number
  /** Das nächste `listen` scheitert mit diesem Grund. */
  failNext(reason: McpBindReason): void
  /** Das nächste `listen` wartet, bis `release` gerufen wird. */
  holdNext(): { release(): void }
}

export function fakeMcpHttpHost(): FakeMcpHttpHost {
  const listens: number[] = []
  const disconnects: (McpServerName | 'all')[] = []
  let closes = 0
  let failure: McpBindReason | undefined
  let hold: Promise<void> | undefined
  let current: McpHttpHandlers | undefined
  return {
    listens,
    disconnects,
    get closes() {
      return closes
    },
    handlers: () => current,
    failNext(reason) {
      failure = reason
    },
    holdNext() {
      let release = (): void => {}
      hold = new Promise((resolve) => (release = resolve))
      return { release: () => release() }
    },
    async listen(port, handlers): Promise<McpListening | { reason: McpBindReason }> {
      listens.push(port)
      const waiting = hold
      hold = undefined
      if (waiting) await waiting
      if (failure) {
        const reason = failure
        failure = undefined
        return { reason }
      }
      current = handlers
      return {
        host: '127.0.0.1',
        port,
        disconnect: async (server) => void disconnects.push(server ?? 'all'),
        close: async () => {
          closes += 1
          current = undefined
        }
      }
    }
  }
}

export interface MemoryTokenFile extends McpTokenFile {
  /** Was zuletzt geschrieben wurde. */
  content: string | undefined
  readonly writes: string[]
  failWrites: boolean
}

export function memoryTokenFile(initial?: string): MemoryTokenFile {
  const file: MemoryTokenFile = {
    content: initial,
    writes: [],
    failWrites: false,
    read: async () => file.content,
    write: async (token) => {
      if (file.failWrites) return { reason: 'write-failed' }
      file.writes.push(token)
      file.content = token
      return { ok: true }
    }
  }
  return file
}

/** Ein Server ohne Werkzeuge, für die Naht der Tickets 04 und 05. */
export function emptyToolServer(name = 'minimap-test'): McpToolServer {
  return {
    name,
    version: '0.0.0',
    tools: () => [],
    call: async () => ({ isError: true, structured: { reason: 'unknown-tool' }, text: 'unknown-tool' })
  }
}
