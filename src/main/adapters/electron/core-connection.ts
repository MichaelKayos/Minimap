/**
 * Port `ConnectionIpc` für die Kern-Erweiterungen im Hauptprozess (erweiterungen/19, Q12): ein Kanalpaar ohne
 * Prozess, sonst wie beim Erweiterungs-Host (`./extension-host-port.ts`). Die eine Seite meldet es als Verbindung der
 * Art `extension-host` an, mit der Marke `core`; über die andere spricht die API v1 der Kern-Erweiterungen
 * (`connectFrames`, `ipc/plugins/core-context.ts`). Alle Kern-Haupt-Teile teilen diese eine Verbindung, wie die Teile
 * im Host die seine.
 *
 * Verbunden wird erst beim ersten `connect`, also beim ersten Gebrauch einer API; bis dahin kostet sie nichts. Meldet
 * sich der Router erst danach an (`router.serve`), bekommt er die schon offene Verbindung nachgereicht.
 */
import { connectFrames, type FrameConnectResult } from '../../../shared/contract/frame-transport'
import { portStream, type MessagePortLike } from '../../../shared/contract/message-port'
import type { ConnectionIpc, OpenedStream } from '../../ports/connection-ipc'

export interface CoreConnectionIpc extends ConnectionIpc {
  /** Verbindet beim ersten Aufruf mit dem Build des Kerns; jeder weitere Aufruf gibt dieselbe Verbindung. */
  connect(build: string): Promise<FrameConnectResult>
}

/** Electron selbst gibt `channel` als `() => new MessageChannelMain()`; Tests ein Paar aus Node. */
export function coreConnectionIpc<Port extends MessagePortLike>(
  channel: () => { port1: Port; port2: Port }
): CoreConnectionIpc {
  const listeners = new Set<(stream: OpenedStream) => void>()
  let opened: OpenedStream | undefined
  let connecting: Promise<FrameConnectResult> | undefined
  return {
    onConnection(listener) {
      listeners.add(listener)
      if (opened) listener(opened)
      return { dispose: () => void listeners.delete(listener) }
    },
    connect(build) {
      if (connecting) return connecting
      const { port1, port2 } = channel()
      const stream: OpenedStream = { kind: 'extension-host', core: true, ...portStream(port1) }
      opened = stream
      for (const listener of listeners) listener(stream)
      connecting = connectFrames(portStream(port2), { build })
      return connecting
    }
  }
}
