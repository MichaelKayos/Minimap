import type {
  Connection,
  ConnectEndEvent,
  EdgeReconnectEvent,
  EdgeReconnectStartEvent,
  VueFlowInstance
} from '@xyflow/vue'
import { addEdge } from '../../../shared/canvas/edit'
import type { CanvasDoc, Side } from '../../../shared/canvas/model'
import { createConnector, type ConnectAction } from '../canvas/connect'
import { flowNodeIdOf, measuredBox, reconnectEdge, sideAt } from '../canvas/interaction'
import { useDomEvent } from './use-dom-event'

interface CanvasConnectDeps {
  editable: () => boolean
  apply: (change: (doc: CanvasDoc) => CanvasDoc) => void
  /** Die Fläche, in der die Knoten liegen. */
  surface: () => HTMLElement | undefined
  flow: Pick<VueFlowInstance, 'getInternalNode' | 'screenToFlowPosition'>
}

/**
 * Kanten einer Canvas ziehen und umhängen (`canvas/connect.ts`). Wie in
 * Obsidian zählt der Knoten unter dem Zeiger, nicht nur ein naher Anschluss.
 */
export function useCanvasConnect({ editable, apply, surface, flow }: CanvasConnectDeps) {
  const connector = createConnector(editable)
  function perform(action: ConnectAction | undefined): void {
    if (!action) return
    if (action.kind === 'connect') {
      const { fromNode, fromSide, toNode, toSide } = action
      apply((d) => addEdge(d, { fromNode, fromSide, toNode, toSide }).doc)
    } else {
      // Ein eigener Schritt: id und alle Felder der Kante bleiben.
      apply((d) => reconnectEdge(d, action.edge, action.end, action.node, action.side))
    }
  }

  /**
   * Wo der Zeiger beim Ziehen einer Kante zuletzt war. Vue Flow rastet an einem nahen Anschluss ein, auch wenn der
   * Zeiger auf einem anderen Knoten liegt; der Knoten unter dem Zeiger soll gewinnen.
   */
  let pointer: { clientX: number; clientY: number } | undefined
  let tracking = false
  useDomEvent(
    'window',
    'pointermove',
    (event) => {
      if (tracking) pointer = { clientX: event.clientX, clientY: event.clientY }
    },
    { capture: true }
  )
  function startTracking(): void {
    pointer = undefined
    tracking = true
  }
  function stopTracking(): void {
    tracking = false
    pointer = undefined
  }
  function underPointer(): { node: string; side: Side } | undefined {
    return pointer ? dropTarget(pointer) : undefined
  }

  function onConnectStart({ nodeId, handleId }: { nodeId?: string; handleId?: string | null }): void {
    startTracking()
    connector.connectStart(nodeId, handleId)
  }
  function onConnect(connection: Connection): void {
    perform(connector.connect(connection, underPointer))
  }
  function onReconnectStart({ edge, handleType }: EdgeReconnectStartEvent): void {
    startTracking()
    connector.reconnectStart(edge.id, handleType)
  }
  /** Vue Flow hat das gezogene Ende an einem Anschluss losgelassen. */
  function onReconnect({ edge, connection }: EdgeReconnectEvent): void {
    perform(connector.reconnect(edge.id, connection, underPointer))
  }
  function onReconnectEnd(): void {
    stopTracking()
    connector.reconnectEnd()
  }
  /** Der Knoten unter dem Punkt und die Seite, deren Rand ihm am nächsten liegt. */
  function dropTarget(event: { clientX: number; clientY: number }): { node: string; side: Side } | undefined {
    const id = flowNodeIdOf(document.elementFromPoint(event.clientX, event.clientY), surface())
    const target = id === undefined ? undefined : flow.getInternalNode(id)
    if (!target || target.hidden) return undefined
    const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY })
    return { node: target.id, side: sideAt(measuredBox(target), point) }
  }
  /**
   * Wie in Obsidian reicht es, die Kante irgendwo auf dem Zielknoten loszulassen; Vue Flow verbindet nur in der
   * Nähe eines Anschlusses. Die Seite ist die, deren Rand dem Zeiger am nächsten liegt. Das gilt beim Anlegen
   * wie beim Umhängen.
   */
  function onConnectEnd({ event }: ConnectEndEvent): void {
    stopTracking()
    perform(connector.connectEnd(() => (event instanceof MouseEvent ? dropTarget(event) : undefined)))
  }

  return { onConnectStart, onConnect, onConnectEnd, onReconnectStart, onReconnect, onReconnectEnd }
}
