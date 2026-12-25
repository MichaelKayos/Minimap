import { watch } from 'vue'
import type { HostInfo } from '../../../shared/host'
import { shellTakesDrop } from '../frame/drag-data'
import type { ShellEntry } from '../stores/shells'
import { shellDropText } from '../terminal/shell-drop'
import { useDropSurface } from './use-drop-surface'

/** Was das Ziehen auf eine Shell braucht; die Komponente reicht Store, API und Terminal herein. */
export interface ShellDropServices {
  entry: () => ShellEntry | undefined
  /** Das System des Rechners (`api.host.id`) und die Wurzel der Umgebung. */
  system: HostInfo['id']
  root: () => string | undefined
  pathOfFile: (file: File) => string
  /** Der Eintrag aus dem Baum dieses Fensters (`useDragStore().marks`). */
  droppedEntry: (data: DataTransfer | null) => string | undefined
  /** Fügt ein wie aus der Zwischenablage (Bracketed Paste, wenn die Shell es will). */
  paste: (text: string) => void
  /** Gibt dem Terminal die Tastatur, wenn sein Feld aktiv ist. */
  focus: () => void
  dragging: () => unknown
}

/**
 * Dateien auf eine Shell ziehen (terminal/61). Nur eine offene Shell mit Antwort auf
 * `shell.open` nimmt etwas an: Ihr Name bestimmt die Schreibweise der Pfade. Eingefügt werden
 * die absoluten Pfade, ohne abzuschicken. Die Stelle, an der das Terminal hängt (`target`),
 * nimmt das Ziehen an, im Feld wie in der Kachel: Dort ist das Terminal selbst `inert` und
 * lässt die Maus durch.
 */
export function useShellDrop(target: () => HTMLElement | undefined, services: ShellDropServices) {
  const surface = useDropSurface(
    (event) => {
      const entry = services.entry()
      return shellTakesDrop({ open: entry?.state === 'open' && entry.shell !== undefined }, event.dataTransfer)
    },
    (transfer) => {
      const text = shellDropText(
        { shell: services.entry()?.shell, system: services.system, root: services.root() },
        services.droppedEntry(transfer),
        () => [...(transfer?.files ?? [])].map((file) => services.pathOfFile(file))
      )
      if (!text) return
      services.paste(text)
      services.focus()
    },
    services.dragging
  )

  watch(
    target,
    (element, _old, onCleanup) => {
      if (!element) return
      element.addEventListener('dragover', surface.dragOver)
      element.addEventListener('dragleave', surface.dragLeave)
      element.addEventListener('drop', surface.drop)
      onCleanup(() => {
        element.removeEventListener('dragover', surface.dragOver)
        element.removeEventListener('dragleave', surface.dragLeave)
        element.removeEventListener('drop', surface.drop)
        surface.over.value = false
      })
    },
    { immediate: true }
  )

  return { dragOverShell: surface.over }
}
