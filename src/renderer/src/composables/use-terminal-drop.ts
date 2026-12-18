import { api } from '../app/api'
import { droppedMention, terminalTakesDrop } from '../explorer/file-drag'
import { useDragStore } from '../stores/drag'
import { droppedInput } from '../terminal/clipboard-paste'
import type { terminalKeysFor } from '../terminal/terminal-keys'
import { useDropSurface } from './use-drop-surface'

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

  /** Die Pfade der gezogenen Dateien, erst auf Nachfrage gelesen. */
  const droppedFiles = (transfer: DataTransfer | null) =>
    transfer ? () => [...transfer.files].map((file) => api.pathOfFile(file)) : undefined

  /**
   * Fügt die Datei in die Eingabe der Session ein, ohne abzuschicken. Wie beim
   * Einfügen aus der Zwischenablage: So sieht claude den Text als Eingefügtes und
   * nicht als einzelne Tasten. Das Leerzeichen dahinter trennt, was folgt.
   */
  const surface = useDropSurface(
    (event) => terminalTakesDrop({ ...target(), windowsDrops: !!keys }, event.dataTransfer),
    (transfer) => {
      const text = droppedInput(droppedMention(transfer), keys?.droppedPathsText, droppedFiles(transfer))
      if (text) insert(text)
    },
    () => drag.dragging
  )

  return {
    dragOverTerminal: surface.over,
    dragOver: surface.dragOver,
    dragLeave: surface.dragLeave,
    drop: surface.drop
  }
}
