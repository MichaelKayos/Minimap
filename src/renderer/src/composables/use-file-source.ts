import type { OpenMode, SearchSource } from '../search/app-search'
import { fileSource } from '../search/sources/files'
import { useDialogsStore, type SearchTarget } from '../stores/dialogs'
import { useViewStore } from '../stores/view'
import { useViewOpenStore } from '../stores/view-open'
import { useFileFeed } from './use-file-feed'
import { useOpenFile } from './use-open-file'

/**
 * Öffnet eine Datei aus der Suche (suche/04), auch aus „Zuletzt verwendet“:
 * Enter wie bisher die Dateisuche (Vorschau, dazu im Baum), mit `target` in dem
 * leeren Feld, aus dem „Datei wählen“ kam; Mod+Enter daneben. Als zuletzt
 * verwendet zählen `showFile`, `showFileBeside` und `useOpenFile` selbst.
 */
function useFileOpener(target: SearchTarget | undefined): (path: string, mode: OpenMode) => void {
  const mainView = useViewStore()
  const mainViewOpen = useViewOpenStore()
  const openFile = useOpenFile()
  return (path, mode) => {
    if (mode === 'beside') return mainViewOpen.showFileBeside(path, 'right')
    // Die Felder wurden inzwischen neu aufgebaut: Das leere Feld gibt es nicht mehr.
    if (target && target.owner !== mainView.restorations) return
    void openFile(path, undefined, target?.pane)
  }
}

/**
 * Die Quelle „Dateien“ der Suche (suche/04) mit ihrem Index, nur in einer
 * Umgebung. Die Liste der Dateien läuft, solange die Suche offen ist.
 */
export function useFileSource(inEnvironment: boolean): SearchSource | undefined {
  if (!inEnvironment) return undefined
  const dialogs = useDialogsStore()
  const feed = useFileFeed()
  // Beim Öffnen eines Treffers ist die Suche schon zu: Das Ziel gilt von ihrem Aufgehen an.
  const target = dialogs.open?.kind === 'app-search' ? dialogs.open.target : undefined
  return fileSource({ find: feed.find, open: useFileOpener(target) })
}
