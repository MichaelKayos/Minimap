import type { Connection } from '../../ports/connection'
import type { DiagnosticEvent } from '../../../shared/diagnostics/extension'
import type { AbsolutePath } from '../../../shared/brands'
import type { MainPart } from './user-extensions'
import type { ExtensionHost } from './extension-host'

// Der Host erhält nur den Schreibzugang, keine Messwerte anderer Instanzen.
interface ExtensionTraces {
  open(
    extension: string,
    root: AbsolutePath | undefined,
    names: readonly string[]
  ): {
    receive(event: DiagnosticEvent): void
    dispose(): void
  }
}
type Access = {
  environmentOf(key: string): AbsolutePath | undefined
  keyOf(id: string, root?: AbsolutePath): string | undefined
  disabled(): readonly string[]
}

/** Der Sender gehört zur Generation, der Schlüssel zur geladenen Instanz.
 * Der Ordner kommt nur aus der Vertrauensverwaltung des Hauptprozesses. */
export function bindExtensionDiagnostics(
  host: Pick<ExtensionHost, 'onParts'>,
  traces: ExtensionTraces | undefined,
  access: Access
) {
  let connection: Connection | undefined
  let parts: readonly MainPart[] = []
  const channels = new Map<string, ReturnType<ExtensionTraces['open']>>()
  function end(key: string) {
    channels.get(key)?.dispose()
    channels.delete(key)
  }
  function reset() {
    for (const key of channels.keys()) end(key)
    connection = undefined
  }
  const subscription = host.onParts((next) => {
    parts = next
    if (!next.length) reset()
    else for (const key of channels.keys()) if (!parts.some((part) => part.key === key)) end(key)
  })
  return {
    opened(sender: Connection) {
      if (connection !== sender) reset()
      connection = sender
    },
    receive(sender: Connection, key: string, event: DiagnosticEvent) {
      if (!traces || sender !== connection || sender.isClosed()) return
      const part = parts.find((item) => item.key === key)
      if (!part?.manifest.diagnostics?.length) return
      const root = key === part.id ? undefined : access.environmentOf(key)
      if ((part.id !== key && !root) || access.disabled().includes(part.id) || access.keyOf(part.id, root) !== key) {
        end(key)
        return
      }
      let channel = channels.get(key)
      if (!channel) {
        if (event.phase !== 'begin' || !part.manifest.diagnostics.includes(event.operation)) return
        channel = traces.open(part.id, root, part.manifest.diagnostics)
        channels.set(key, channel)
      }
      channel.receive(event)
    },
    dispose() {
      subscription.dispose()
      reset()
      parts = []
    }
  }
}
