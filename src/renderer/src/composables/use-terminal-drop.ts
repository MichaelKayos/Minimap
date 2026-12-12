import { ref, watch } from 'vue'
import { api } from '../app/api'
import { droppedMention, terminalTakesDrop } from '../explorer/file-drag'
import { useDragStore } from '../stores/drag'
import { droppedInput } from '../terminal/clipboard-paste'
import type { terminalKeysFor } from '../terminal/terminal-keys'

/** Der Zustand des Terminals, nach dem es eine gezogene Datei annimmt (`terminalTakesDrop`). */
interface DropTarget {
  fullscreen: boolean
  attachState: string
}

/**
 * Dateien aufs Terminal einer Session ziehen: Eine Datei aus dem Baum nimmt
 * nur das bedienbare Terminal an, unter Windows (`keys`) auch Dateien und
 * Ordner aus dem Explorer. `insert` fügt den Text ein wie aus der Zwischenablage.
 */
export function useTerminalDrop(
  target: () => DropTarget,
  keys: ReturnType<typeof terminalKeysFor>,
  insert: (text: string) => void
) {
  const drag = useDragStore()
  const dragOverTerminal = ref(false)

  function takes(event: DragEvent): boolean {
    return terminalTakesDrop({ ...target(), windowsDrops: !!keys }, event.dataTransfer)
  }

  /** Erst das Abfangen erlaubt das Loslassen. */
  function dragOver(event: DragEvent): void {
    if (!takes(event)) return
    event.preventDefault()
    event.dataTransfer!.dropEffect = 'copy'
    dragOverTerminal.value = true
  }

  function dragLeave(event: DragEvent): void {
    const surface = event.currentTarget
    if (surface instanceof HTMLElement && event.relatedTarget instanceof Node && surface.contains(event.relatedTarget))
      return
    dragOverTerminal.value = false
  }

  /**
   * Fügt die Datei in die Eingabe der Session ein, ohne abzuschicken. Wie beim
   * Einfügen aus der Zwischenablage: So sieht claude den Text als Eingefügtes und
   * nicht als einzelne Tasten. Das Leerzeichen dahinter trennt, was folgt.
   */
  function drop(event: DragEvent): void {
    dragOverTerminal.value = false
    if (!takes(event)) return
    event.preventDefault()
    const transfer = event.dataTransfer
    const text = droppedInput(droppedMention(transfer), keys?.droppedPathsText, droppedFiles(transfer))
    if (text) insert(text)
  }

  /** Die Pfade der gezogenen Dateien, erst auf Nachfrage gelesen. */
  const droppedFiles = (transfer: DataTransfer | null) =>
    transfer ? () => [...transfer.files].map((file) => api.pathOfFile(file)) : undefined

  watch(
    () => drag.dragging,
    (dragging) => {
      if (!dragging) dragOverTerminal.value = false
    }
  )

  return { dragOverTerminal, dragOver, dragLeave, drop }
}
