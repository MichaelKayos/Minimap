/**
 * Das Anlegen und Umhängen von Kanten, wie Vue Flow es meldet: Ereignisse hinein, Entscheidungen heraus.
 * Vue Flow meldet beim Umhängen zuerst `connectStart` (vom festen Ende aus), danach `reconnectStart`,
 * das den angefangenen Anschluss wieder verwirft.
 */
import type { Side } from '../../../shared/canvas/model'
import type { EdgeEnd } from './interaction'

export const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

/** Die Seite hinter dem Namen eines Anschlusses, oder `undefined`. */
export function asSide(handle: string | null | undefined): Side | undefined {
  return SIDES.find((side) => side === handle)
}

/** Wohin eine Kante loslief: der Knoten und die Seite. */
export interface DropTarget {
  node: string
  side: Side
}

export type ConnectAction =
  | { kind: 'connect'; fromNode: string; fromSide: Side; toNode: string; toSide: Side }
  | { kind: 'reconnect'; edge: string; end: EdgeEnd; node: string; side: Side }

export interface Connector {
  connectStart(nodeId: string | undefined, handleId: string | null | undefined): void
  connect(connection: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }): ConnectAction | undefined
  /** `handleType` ist das feste Ende, das Vue Flow meldet. */
  reconnectStart(edgeId: string, handleType: string): void
  reconnect(
    edgeId: string,
    connection: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }
  ): ConnectAction | undefined
  reconnectEnd(): void
  /**
   * Die Kante wurde losgelassen, womöglich nicht an einem Anschluss. `dropTarget` fragt nur, wenn es etwas zu tun
   * gibt, denn es kostet eine Abfrage der Oberfläche.
   */
  connectEnd(dropTarget: () => DropTarget | undefined): ConnectAction | undefined
}

export function createConnector(editable: () => boolean): Connector {
  /** Die angefangene Kante, bis Vue Flow sie verbunden hat oder sie losgelassen ist. */
  let connecting: DropTarget | undefined
  /** Die Kante, deren Ende gerade gezogen wird; `end` ist das gezogene Ende. */
  let reconnecting: { edge: string; end?: EdgeEnd } | undefined

  function connectAction(fromNode: string, fromSide: Side, toNode: string, toSide: Side): ConnectAction | undefined {
    if (!editable() || fromNode === toNode) return undefined
    return { kind: 'connect', fromNode, fromSide, toNode, toSide }
  }
  function reconnectAction(edge: string, end: EdgeEnd, node: string, side: Side): ConnectAction | undefined {
    return editable() ? { kind: 'reconnect', edge, end, node, side } : undefined
  }

  return {
    connectStart(nodeId, handleId) {
      connecting = undefined
      const side = asSide(handleId)
      if (nodeId !== undefined && side) connecting = { node: nodeId, side }
    },
    connect({ source, target, sourceHandle, targetHandle }) {
      connecting = undefined
      const fromSide = asSide(sourceHandle)
      const toSide = asSide(targetHandle)
      if (!fromSide || !toSide) return undefined
      return connectAction(source, fromSide, target, toSide)
    },
    reconnectStart(edgeId, handleType) {
      connecting = undefined
      // Vue Flow verbindet vom festen Ende aus: Ist das das Ziel, wird der Anfang gezogen.
      reconnecting = editable() ? { edge: edgeId, end: handleType === 'target' ? 'from' : 'to' } : undefined
    },
    reconnect(edgeId, connection) {
      const end = reconnecting?.edge === edgeId ? reconnecting.end : undefined
      reconnecting = undefined
      if (end === undefined) return undefined
      const node = end === 'from' ? connection.source : connection.target
      const side = asSide(end === 'from' ? connection.sourceHandle : connection.targetHandle)
      return side ? reconnectAction(edgeId, end, node, side) : undefined
    },
    reconnectEnd() {
      reconnecting = undefined
    },
    connectEnd(dropTarget) {
      const from = connecting
      const moved = reconnecting
      connecting = undefined
      reconnecting = undefined
      const drop = from || moved?.end ? dropTarget() : undefined
      if (!drop) return undefined
      if (from) return connectAction(from.node, from.side, drop.node, drop.side)
      return moved?.end ? reconnectAction(moved.edge, moved.end, drop.node, drop.side) : undefined
    }
  }
}
