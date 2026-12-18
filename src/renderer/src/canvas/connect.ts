/**
 * Das Anlegen und Umhängen von Kanten, wie Vue Flow es meldet: Ereignisse hinein, Entscheidungen heraus.
 * Vue Flow meldet beim Umhängen zuerst `connectStart` (vom festen Ende aus), danach `reconnectStart`,
 * das den angefangenen Anschluss wieder verwirft.
 */
import { addEdge } from '../../../shared/canvas/edit'
import type { CanvasDoc, Side } from '../../../shared/canvas/model'
import { reconnectEdge, type EdgeEnd } from './interaction'

const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

/** Die Seite hinter dem Namen eines Anschlusses, oder `undefined`. */
export function asSide(handle: string | null | undefined): Side | undefined {
  return SIDES.find((side) => side === handle)
}

/** Wohin eine Kante loslief: der Knoten und die Seite. */
interface DropTarget {
  node: string
  side: Side
}

export type ConnectAction =
  | { kind: 'connect'; fromNode: string; fromSide: Side; toNode: string; toSide: Side }
  | { kind: 'reconnect'; edge: string; end: EdgeEnd; node: string; side: Side }

interface Connector {
  connectStart(nodeId: string | undefined, handleId: string | null | undefined): void
  /**
   * `under` nennt den Knoten unter dem Zeiger: Er gewinnt gegen den nahen Anschluss eines anderen Knotens, an dem
   * Vue Flow eingerastet ist.
   */
  connect(
    connection: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null },
    under?: () => DropTarget | undefined
  ): ConnectAction | undefined
  /** `handleType` ist das feste Ende, das Vue Flow meldet. */
  reconnectStart(edgeId: string, handleType: string): void
  reconnect(
    edgeId: string,
    connection: { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null },
    under?: () => DropTarget | undefined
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

  /** Liegt der Zeiger auf einem anderen Knoten als dem, an dem Vue Flow einrastete, gilt jener. */
  function preferUnder(snapped: DropTarget, under: (() => DropTarget | undefined) | undefined): DropTarget {
    const pointed = under?.()
    return pointed && pointed.node !== snapped.node ? pointed : snapped
  }

  return {
    connectStart(nodeId, handleId) {
      connecting = undefined
      const side = asSide(handleId)
      if (nodeId !== undefined && side) connecting = { node: nodeId, side }
    },
    connect({ source, target, sourceHandle, targetHandle }, under) {
      connecting = undefined
      const fromSide = asSide(sourceHandle)
      const toSide = asSide(targetHandle)
      if (!fromSide || !toSide) return undefined
      const drop = preferUnder({ node: target, side: toSide }, under)
      return connectAction(source, fromSide, drop.node, drop.side)
    },
    reconnectStart(edgeId, handleType) {
      connecting = undefined
      // Vue Flow verbindet vom festen Ende aus: Ist das das Ziel, wird der Anfang gezogen.
      reconnecting = editable() ? { edge: edgeId, end: handleType === 'target' ? 'from' : 'to' } : undefined
    },
    reconnect(edgeId, connection, under) {
      const end = reconnecting?.edge === edgeId ? reconnecting.end : undefined
      reconnecting = undefined
      if (end === undefined) return undefined
      const node = end === 'from' ? connection.source : connection.target
      const side = asSide(end === 'from' ? connection.sourceHandle : connection.targetHandle)
      if (!side) return undefined
      const drop = preferUnder({ node, side }, under)
      return reconnectAction(edgeId, end, drop.node, drop.side)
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

/** Was eine gemeldete Kante am Dokument ändert: eine neue Kante oder ein umgehängtes Ende. */
export function applyConnect(doc: CanvasDoc, action: ConnectAction): CanvasDoc {
  if (action.kind !== 'connect') return reconnectEdge(doc, action.edge, action.end, action.node, action.side)
  const { fromNode, fromSide, toNode, toSide } = action
  return addEdge(doc, { fromNode, fromSide, toNode, toSide }).doc
}
