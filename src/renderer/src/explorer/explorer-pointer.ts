import { clickOutcome } from './explorer-view'
import { measureAfterPaint } from '../util/performance'
/** Was hier von einer Zeile des Baums zählt (ein Eintrag, kein Hinweis). */
interface PointerRow {
  path: string
  kind: 'file' | 'folder'
  expandable: boolean
}

/** Ein Wert, den der Baum hält und hier gesetzt wird (ein `Ref` der Komponente passt). */
type Held<T> = { value: T }

interface PointerInputs<Row extends PointerRow> {
  /** macOS wählt mit Cmd einzeln dazu, die anderen mit Strg. */
  isMac: boolean
  /** Die Auswahl, ihr Anker (`useExplorerSelection`) und die Zeile unter dem Cursor (`useExplorerViewport`). */
  selection: Held<string[]>
  anchorPath: Held<string | undefined>
  cursorPath: Held<string | undefined>
  /** Die Datei im aktiven Feld. */
  active: () => string | undefined
  /** Die Pfade aller Einträge in der Reihenfolge des Baums. */
  entryPaths: () => readonly string[]
  /** Die Datei steht schon in einem Feld. */
  inField: (row: Row) => boolean
  /** Was die Zeile beim Ziehen aufs Terminal einfügt. */
  mention: (row: Row) => string | undefined
}

/** Was ein Klick oder Ziehen auslöst; der Baum reicht Stores, Fokus und `emit` herein. */
interface PointerServices {
  focusTree: () => void
  /** Klappt einen Ordner auf oder zu (`useExplorerStore().toggle`). */
  toggle: (path: string) => void
  /** Zeigt die Datei im Hauptbereich; `false`, wenn eine Canvas mit Änderungen es abwendet. */
  showFile: (path: string) => Promise<boolean>
  /** Die Datei ist geöffnet (`emit('open-file')`). */
  opened: (path: string) => void
  /** Merkt sich den Zug und legt seine Marke in die Daten (`useDragStore().marks`). */
  startFileDrag: (data: DataTransfer, mention: string, path: string, kind: 'file' | 'folder') => void
  /** Eine Datei zieht in die Randzonen (`useDragStore().fileDragStarted`). */
  fileDragStarted: (path: string) => void
}

/**
 * Klicken und Ziehen im Datei-Baum (infrastructure/27): Strg/Cmd-Klick schaltet einen Eintrag um,
 * Umschalt-Klick wählt bis zu ihm, sonst öffnet der Klick: einen Ordner klappt er auf oder zu,
 * eine Datei zeigt er im Hauptbereich. Gezogen wird, was sich aufs Terminal einfügen lässt.
 */
export function explorerPointer<Row extends PointerRow>(inputs: PointerInputs<Row>, services: PointerServices) {
  const { selection, anchorPath, cursorPath } = inputs

  function clicked(row: Row): void {
    cursorPath.value = row.path
    services.focusTree()
    if (row.expandable) {
      measureAfterPaint('minimap.explorer.toggle-folder')
      services.toggle(row.path)
    } else if (row.kind === 'file') {
      measureAfterPaint('minimap.explorer.open-file')
      // Eine Canvas mit Änderungen fragt erst; wer danach den Fokus setzt, kommt erst nach dem Wechsel dran.
      void services.showFile(row.path).then((shown) => shown && services.opened(row.path))
    }
  }

  function pointed(event: MouseEvent, row: Row): void {
    const toggle = inputs.isMac ? event.metaKey : event.ctrlKey
    const outcome = clickOutcome(
      { selection: selection.value, anchor: anchorPath.value, cursor: cursorPath.value, active: inputs.active() },
      inputs.entryPaths(),
      row.path,
      { toggle, shift: event.shiftKey }
    )
    anchorPath.value = outcome.anchor
    if (outcome.kind === 'open') {
      selection.value = []
      clicked(row)
      return
    }
    services.focusTree()
    selection.value = outcome.selection
    cursorPath.value = row.path
  }

  function dragStarted(event: DragEvent, row: Row): void {
    const mention = inputs.mention(row)
    if (mention === undefined || !event.dataTransfer) return event.preventDefault()
    services.startFileDrag(event.dataTransfer, mention, row.path, row.kind)
    // Ein Ordner und eine Datei, die schon in einem Feld steht (app-rahmen/39), gehen nur
    // als `@pfad` ins Terminal: keine Randzonen.
    if (row.kind === 'file' && !inputs.inField(row)) services.fileDragStarted(row.path)
  }

  return { clicked, pointed, dragStarted }
}
