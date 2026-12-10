/**
 * Verknüpfen durch Ziehen im Session-Baum (sessions/51): Eine Session, die
 * noch an nichts hängt, kommt beim Loslassen auf der Überschrift eines
 * Features an das Feature, auf der Zeile eines Tickets an das Ticket. Welche
 * Zeilen das dürfen, sagt `session-tree-link.ts`; hier nur der Zug selbst.
 * Unabhängig davon bleibt das Ziehen an den Rand eines Feldes.
 */
import { ref } from 'vue'
import type { Session } from '../../../shared/session'
import type { TreeRow } from '../sessions/session-tree'
import { linkableRow, linkTargetOf } from '../sessions/session-tree-link'
import { useWorkflowWritesStore } from '../stores/workflow-writes'

const LINK_TYPE = 'application/x-minimap-session-link'

export function useTreeLinkDrag() {
  const writes = useWorkflowWritesStore()
  /** Die gezogene Session, solange der Zug läuft. */
  const dragged = ref<string>()
  /** Die Zeile, über der sie gerade schwebt und die sie aufnähme. */
  const dropKey = ref<string>()

  /** Beginnt den Zug zum Verknüpfen, wenn die Zeile das darf. `true`, wenn er läuft. */
  function start(row: TreeRow<Session>, data: DataTransfer): boolean {
    if (row.node.kind !== 'session' || !linkableRow(row)) return false
    dragged.value = row.node.session.id
    data.setData(LINK_TYPE, row.node.session.id)
    return true
  }

  function over(row: TreeRow<Session>, event: DragEvent): void {
    if (!dragged.value || !linkTargetOf(row.node)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'link'
    dropKey.value = row.node.key
  }

  function leave(row: TreeRow<Session>): void {
    if (dropKey.value === row.node.key) dropKey.value = undefined
  }

  function end(): void {
    dragged.value = undefined
    dropKey.value = undefined
  }

  function drop(row: TreeRow<Session>, event: DragEvent): void {
    const target = linkTargetOf(row.node)
    const sessionId = dragged.value
    end()
    if (!target || !sessionId) return
    event.preventDefault()
    if (target.kind === 'ticket') void writes.linkSession(target.path, sessionId)
    else void writes.linkFeatureSession(target.id, sessionId)
  }

  return { dragged, dropKey, start, over, leave, drop, end }
}
