import { startSessionDrag, startShellDrag, type SidebarDragItem } from '../explorer/file-drag'
import { useDragStore } from '../stores/drag'
import { useRightSidebarStore } from '../stores/right-sidebar'

/** Titel von Sessions und Terminals sind Griffe für die rechte Seitenleiste. */
export function useSidebarDragSource() {
  const sidebar = useRightSidebarStore()
  const drag = useDragStore()

  function start(event: DragEvent, item: SidebarDragItem): void {
    const data = event.dataTransfer
    if (!data || !sidebar.canDock(item)) return event.preventDefault()
    if ('sessionId' in item) startSessionDrag(data, item.sessionId)
    else startShellDrag(data, item.shellId)
    drag.contentDragStarted(item, true)
  }

  function bind(item: SidebarDragItem | undefined): Record<string, unknown> {
    if (!item || !sidebar.canDock(item)) return {}
    return {
      draggable: 'true',
      onDragstart: (event: DragEvent) => start(event, item),
      onDragend: drag.fileDragEnded
    }
  }

  return { start, bind }
}
