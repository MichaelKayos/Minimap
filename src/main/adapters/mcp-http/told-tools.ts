/**
 * Was eine MCP-Sitzung zuletzt von `tools/list` weiß (agenten-zugriff/24): Ändert sich die Liste für ihren Aufrufer,
 * geht einmal `notifications/tools/list_changed` hinaus. Eine Sitzung, die nie nach der Liste fragte, bekommt nichts.
 */
import type { McpToolAsker, McpToolServer } from '../../ports/mcp-endpoint'

type Tools = ReturnType<McpToolServer['tools']>

export function toldTools(handler: McpToolServer, notify: () => void) {
  let last: { asker: McpToolAsker; names: string } | undefined
  let watched: { dispose(): void } | undefined
  let ended = false
  const read = (asker: McpToolAsker): Tools => {
    const tools = handler.tools(asker)
    last = { asker, names: JSON.stringify(tools.map(({ name }) => name)) }
    return tools
  }
  return {
    list(asker: McpToolAsker): Tools {
      if (!ended)
        watched ??= handler.onToolsChanged?.(() => {
          const before = last
          if (!before) return
          read(before.asker)
          if (last?.names !== before.names) notify()
        })
      return read(asker)
    },
    dispose() {
      ended = true
      watched?.dispose()
    }
  }
}
