import type { Session } from '../../../shared/session'
import { startSessionDrag, startShellDrag } from '../explorer/file-drag'
import { canOpen } from '../sessions/session-facts'
import type { TreeRow as AnyTreeRow } from '../sessions/session-tree'
import { linkableRow } from '../sessions/session-tree-link'
import { useDragStore } from '../stores/drag'
import { useRightSidebarStore } from '../stores/right-sidebar'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useSidebarDragSource } from './use-sidebar-drag-source'
import { useTreeLinkDrag } from './use-tree-link-drag'

type TreeRow = AnyTreeRow<Session>

interface TreeDragDeps {
  /** Steht die Session schon in einem Feld der Anordnung (app-rahmen/39)? */
  inField: (session: Session) => boolean
  /** Steht die Session oder Shell der Zeile in einem Feld? */
  inFieldRow: (row: TreeRow) => boolean
  hideTip: () => void
}

/**
 * Zeilen des Session-Baums ziehen: eine Session oder Shell an den Rand eines
 * Feldes oder in die rechte Seitenleiste, eine oberste Session auf eine
 * Feature- oder Ticket-Zeile zum Verknüpfen (`useTreeLinkDrag`).
 */
export function useSessionTreeDrag({ inField, inFieldRow, hideTip }: TreeDragDeps) {
  const sidebar = useRightSidebarStore()
  const sidebarDrag = useSidebarDragSource()
  const terminals = useTerminalsStore()
  const drag = useDragStore()
  const mainView = useViewStore()
  const linkDrag = useTreeLinkDrag()

  /** Eine Session, die in keinem Feld steht und sich öffnen lässt, kann man an den Rand eines Feldes ziehen. */
  function draggableSession(row: TreeRow): boolean {
    const session = row.node.kind === 'session' ? row.node.session : undefined
    if (!session || (inField(session) && !mainView.arrangement?.fixed) || !mainView.layout) return false
    return canOpen(session) || terminals.openIds.includes(session.id)
  }

  /** Zum Verknüpfen ziehbar: eine oberste Session, die in keinem Feld steht (sessions/54, sessions/55). */
  const linkableSession = (row: TreeRow): boolean => linkableRow(row) && !inFieldRow(row)

  const shellFillsWorkspace = (): boolean => !!mainView.layout && !!mainView.arrangement?.fixed

  function draggableRow(row: TreeRow): boolean | undefined {
    const { node } = row
    if (node.kind === 'shell') return shellFillsWorkspace() || sidebar.canDock({ shellId: node.shell.id })
    if (node.kind !== 'session') return undefined
    return draggableSession(row) || linkableSession(row) || sidebar.canDock({ sessionId: node.session.id })
  }

  function dragStarted(row: TreeRow, event: DragEvent): void {
    hideTip()
    const { node } = row
    if (node.kind === 'shell') {
      const item = { shellId: node.shell.id }
      if (!shellFillsWorkspace() || !event.dataTransfer) return sidebarDrag.start(event, item)
      startShellDrag(event.dataTransfer, item.shellId)
      drag.contentDragStarted(item)
      return
    }
    if (node.kind !== 'session' || !event.dataTransfer) return event.preventDefault()
    const item = { sessionId: node.session.id }
    const toEdge = draggableSession(row)
    const toLink = linkableSession(row) && linkDrag.start(row, event.dataTransfer)
    const toSidebar = sidebar.canDock(item)
    if (!toEdge && !toLink && !toSidebar) return event.preventDefault()
    if (toEdge || toSidebar) {
      startSessionDrag(event.dataTransfer, node.session.id)
      drag.contentDragStarted(item, !toEdge)
    }
    if (toLink) event.dataTransfer.effectAllowed = toEdge || toSidebar ? 'linkMove' : 'link'
  }

  function dragEnded(): void {
    linkDrag.end()
    drag.fileDragEnded()
  }

  return { linkDrag, draggableRow, dragStarted, dragEnded }
}
