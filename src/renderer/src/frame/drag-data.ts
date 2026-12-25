/**
 * Die Daten beim Ziehen im Fenster: Dateien und Ordner, Sessions, Shells, Felder und die Karten für
 * Neues. In den gezogenen Daten liegt nur eine zufällige Marke. Was sie bedeutet, merkt sich das
 * Fenster selbst (`createDragMarks`): Daten von außen kann jedes Programm beliebig füllen.
 *
 * Das Modul selbst hält keinen Zustand; die Marken gehören dem Store `drag`.
 */
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'

/** Was die Karten „Neue Session“ und „Neues Terminal“ im Fenster „Daneben“ öffnen (terminal/56). */
export type NewKind = 'session' | 'shell'

/** Was in der rechten Seitenleiste Platz hat: eine Session oder eine Shell. */
export type SidebarDragItem = { sessionId: SessionId } | { shellId: string }

/** Was am Rand losgelassen wird: eine Datei, eine Session, eine Shell, ein Feld oder etwas Neues (`fresh`). */
export type Dropped = { path: string } | { pane: PaneId } | { fresh: NewKind } | SidebarDragItem

const FILE_TYPE = 'application/x-minimap-file'
/** Zusätzlich bei einem Ordner: Er geht nur ins Terminal, nicht an den Rand. */
const FOLDER_TYPE = 'application/x-minimap-folder'
const SESSION_TYPE = 'application/x-minimap-session'
const SHELL_TYPE = 'application/x-minimap-shell'
const PANE_TYPE = 'application/x-minimap-pane'
const NEW_TYPE = 'application/x-minimap-new'

/** Der neueste Zug einer Art; ein neuer ersetzt ihn, die Züge anderer Art bleiben. */
function markOf<T>(type: string, effect: 'copy' | 'move') {
  let latest: { token: string; value: T } | undefined
  return {
    /** Legt eine neue Marke in die Daten und gibt sie zurück. */
    start(data: DataTransfer, value: T): string {
      latest = { token: crypto.randomUUID(), value }
      data.setData(type, latest.token)
      data.effectAllowed = effect
      return latest.token
    },
    /** Beim Loslassen. `undefined`: Die Daten tragen nicht die Marke des neuesten Zugs. */
    read(data: DataTransfer | null): T | undefined {
      const token = data?.getData(type)
      return token && token === latest?.token ? latest.value : undefined
    },
    forget(): void {
      latest = undefined
    }
  }
}

/**
 * Die Marken der neuesten Züge eines Fensters, je Art eine. Der Store `drag` hält sie (`marks`) und
 * bestimmt ihre Lebensdauer: Ein Zug darf nach seinem Ende stehen bleiben, denn seine Marke trägt
 * nichts anderes; mit der Umgebung verfällt er (`forget`), denn sein Pfad gilt nur in ihr.
 */
export function createDragMarks() {
  const file = markOf<{ mention: string; path: string; folder: boolean }>(FILE_TYPE, 'copy')
  const session = markOf<{ sessionId: SessionId }>(SESSION_TYPE, 'move')
  const shell = markOf<{ shellId: string }>(SHELL_TYPE, 'move')
  const pane = markOf<{ pane: PaneId }>(PANE_TYPE, 'move')
  const fresh = markOf<{ fresh: NewKind }>(NEW_TYPE, 'move')

  /** Eine Datei oder ein Ordner aus dem Baum. `path`: relativ zur Umgebung, für die Vorschau. */
  function startFileDrag(data: DataTransfer, mention: string, path: string, kind: 'file' | 'folder' = 'file'): void {
    const folder = kind === 'folder'
    const token = file.start(data, { mention, path, folder })
    if (folder) data.setData(FOLDER_TYPE, token)
  }

  /** Beim Loslassen am Rand. `undefined`: Das kommt nicht aus dem Baum dieses Fensters, oder es ist ein Ordner. */
  function droppedPath(data: DataTransfer | null): string | undefined {
    const drag = file.read(data)
    return drag && !drag.folder ? drag.path : undefined
  }

  return {
    startFileDrag,
    startSessionDrag: (data: DataTransfer, sessionId: SessionId): void => void session.start(data, { sessionId }),
    startShellDrag: (data: DataTransfer, shellId: string): void => void shell.start(data, { shellId }),
    /** Ein Feld wird an seiner Kopfzeile gezogen (app-rahmen/40). */
    startPaneDrag: (data: DataTransfer, id: PaneId): void => void pane.start(data, { pane: id }),
    /**
     * Eine der Karten „Neue Session“ und „Neues Terminal“ wird aus dem Popup gezogen (terminal/56):
     * Am Rand öffnet sie sich wie mit einer Seite gewählt.
     */
    startNewDrag: (data: DataTransfer, what: NewKind): void => void fresh.start(data, { fresh: what }),
    /** Beim Loslassen im Terminal einer Session. `undefined`: Das kommt nicht aus dem Baum dieses Fensters. */
    droppedMention: (data: DataTransfer | null): string | undefined => file.read(data)?.mention,
    /**
     * Beim Loslassen auf einer Shell (terminal/61): der Eintrag relativ zur Umgebung,
     * Datei wie Ordner. `undefined`: Das kommt nicht aus dem Baum dieses Fensters.
     */
    droppedEntry: (data: DataTransfer | null): string | undefined => file.read(data)?.path,
    droppedPath,
    /** Beim Loslassen am Rand. `undefined`: Das kommt nicht aus diesem Fenster. */
    droppedTarget(data: DataTransfer | null): Dropped | undefined {
      const path = droppedPath(data)
      if (path !== undefined) return { path }
      return pane.read(data) ?? session.read(data) ?? shell.read(data) ?? fresh.read(data)
    },
    /** Alle Züge verfallen: Was noch schwebt, nimmt danach nichts mehr an. */
    forget(): void {
      for (const mark of [file, session, shell, pane, fresh]) mark.forget()
    }
  }
}

/** Schon beim Darüberziehen: Die Daten selbst sind erst beim Loslassen lesbar. */
export function isFileDrag(data: DataTransfer | null): boolean {
  return !!data?.types.includes(FILE_TYPE)
}

/** Datei, Session, Shell, Feld oder etwas Neues: das nehmen die Randzonen an, einen Ordner nicht. */
export function isEdgeDrag(data: DataTransfer | null): boolean {
  return (
    (isFileDrag(data) && !data?.types.includes(FOLDER_TYPE)) ||
    [SESSION_TYPE, SHELL_TYPE, PANE_TYPE, NEW_TYPE].some((type) => !!data?.types.includes(type))
  )
}

/**
 * Eine Datei aus dem Baum nimmt nur das bedienbare Terminal an (Vollbild, attach läuft),
 * unter Windows (`windowsDrops`) auch Dateien und Ordner aus dem Explorer.
 */
export function terminalTakesDrop(
  terminal: { fullscreen: boolean; attachState: string; windowsDrops: boolean },
  data: DataTransfer | null
): boolean {
  if (!terminal.fullscreen || terminal.attachState !== 'running') return false
  return isFileDrag(data) || (terminal.windowsDrops && !!data?.types.includes('Files'))
}

/**
 * Eine offene Shell nimmt Einträge aus dem Baum und Dateien von außen an, auf
 * jedem System, im Feld wie in der Kachel (terminal/61). Sessions, Felder und
 * Fremdes nicht.
 */
export function shellTakesDrop(shell: { open: boolean }, data: DataTransfer | null): boolean {
  return shell.open && (isFileDrag(data) || !!data?.types.includes('Files'))
}
