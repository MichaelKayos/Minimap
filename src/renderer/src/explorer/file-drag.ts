/**
 * Das Ziehen einer Datei oder eines Ordners aus dem Baum aufs Terminal. In den gezogenen Daten
 * liegt nur eine zufällige Marke. Was eingefügt wird, merkt sich das Fenster
 * selbst: Daten von außen kann jedes Programm beliebig füllen.
 */
import type { PaneId } from '../../../shared/pane'
import type { NewKind } from '../sessions/session-picker'
import type { SessionId } from '../../../shared/brands'

const DRAG_TYPE = 'application/x-minimap-file'

/** Der neueste Zug. Er darf stehen bleiben: Seine Marke trägt nichts anderes. */
let latest: { token: string; mention: string; path: string; folder: boolean } | undefined

/** Zusätzlich bei einem Ordner: Er geht nur ins Terminal, nicht an den Rand. */
const FOLDER_TYPE = 'application/x-minimap-folder'

/** `path`: relativ zur Umgebung, für die Vorschau. */
export function startFileDrag(
  data: DataTransfer,
  mention: string,
  path: string,
  kind: 'file' | 'folder' = 'file'
): void {
  latest = { token: crypto.randomUUID(), mention, path, folder: kind === 'folder' }
  data.setData(DRAG_TYPE, latest.token)
  if (latest.folder) data.setData(FOLDER_TYPE, latest.token)
  data.effectAllowed = 'copy'
}

/** Schon beim Darüberziehen: Die Daten selbst sind erst beim Loslassen lesbar. */
export function isFileDrag(data: DataTransfer | null): boolean {
  return !!data?.types.includes(DRAG_TYPE)
}

/** Der Zug aus dem Baum dieses Fensters, dessen Marke `data` trägt. */
function ownDrag(data: DataTransfer | null): typeof latest {
  const token = data?.getData(DRAG_TYPE)
  return token && token === latest?.token ? latest : undefined
}

/** Beim Loslassen. `undefined`: Das kommt nicht aus dem Baum dieses Fensters. */
export function droppedMention(data: DataTransfer | null): string | undefined {
  return ownDrag(data)?.mention
}

/**
 * Beim Loslassen auf einer Shell (terminal/61): der Eintrag relativ zur Umgebung,
 * Datei wie Ordner. `undefined`: Das kommt nicht aus dem Baum dieses Fensters.
 */
export function droppedEntry(data: DataTransfer | null): string | undefined {
  return ownDrag(data)?.path
}

/** Beim Loslassen am Rand. `undefined`: Das kommt nicht aus dem Baum dieses Fensters. */
export function droppedPath(data: DataTransfer | null): string | undefined {
  const drag = ownDrag(data)
  return drag && !drag.folder ? drag.path : undefined
}

const SESSION_TYPE = 'application/x-minimap-session'
const SHELL_TYPE = 'application/x-minimap-shell'

/** Der neueste Zug einer Session aus dem Popup, mit eigener Marke. */
let latestSession: { token: string; sessionId: SessionId } | undefined
let latestShell: { token: string; shellId: string } | undefined

export function startSessionDrag(data: DataTransfer, sessionId: SessionId): void {
  latestSession = { token: crypto.randomUUID(), sessionId }
  data.setData(SESSION_TYPE, latestSession.token)
  data.effectAllowed = 'move'
}

export function startShellDrag(data: DataTransfer, shellId: string): void {
  latestShell = { token: crypto.randomUUID(), shellId }
  data.setData(SHELL_TYPE, latestShell.token)
  data.effectAllowed = 'move'
}

const PANE_TYPE = 'application/x-minimap-pane'

/** Der neueste Zug eines Feldes an seiner Kopfzeile (app-rahmen/40), mit eigener Marke. */
let latestPane: { token: string; pane: PaneId } | undefined

/** Ein Feld wird an seiner Kopfzeile gezogen. */
export function startPaneDrag(data: DataTransfer, pane: PaneId): void {
  latestPane = { token: crypto.randomUUID(), pane }
  data.setData(PANE_TYPE, latestPane.token)
  data.effectAllowed = 'move'
}

const NEW_TYPE = 'application/x-minimap-new'

/** Der neueste Zug einer der Karten „Neue Session“ und „Neues Terminal“ aus dem Popup (terminal/56). */
let latestNew: { token: string; what: NewKind } | undefined

/** Eine der beiden neuen Karten wird gezogen: Am Rand öffnet sie sich wie mit einer Seite gewählt. */
export function startNewDrag(data: DataTransfer, what: NewKind): void {
  latestNew = { token: crypto.randomUUID(), what }
  data.setData(NEW_TYPE, latestNew.token)
  data.effectAllowed = 'move'
}

/** Was am Rand losgelassen wird: eine Datei, eine Session, ein Feld oder etwas Neues (`fresh`). */
export type SidebarDragItem = { sessionId: SessionId } | { shellId: string }
export type Dropped = { path: string } | { pane: PaneId } | { fresh: NewKind } | SidebarDragItem

/** Datei, Session, Feld oder etwas Neues: das nehmen die Randzonen an, einen Ordner nicht. */
export function isEdgeDrag(data: DataTransfer | null): boolean {
  return (
    (isFileDrag(data) && !data?.types.includes(FOLDER_TYPE)) ||
    !!data?.types.includes(SESSION_TYPE) ||
    !!data?.types.includes(SHELL_TYPE) ||
    !!data?.types.includes(PANE_TYPE) ||
    !!data?.types.includes(NEW_TYPE)
  )
}

/** Beim Loslassen am Rand. `undefined`: Das kommt nicht aus diesem Fenster. */
export function droppedTarget(data: DataTransfer | null): Dropped | undefined {
  const path = droppedPath(data)
  if (path !== undefined) return { path }
  const paneToken = data?.getData(PANE_TYPE)
  if (paneToken && paneToken === latestPane?.token) return { pane: latestPane.pane }
  const token = data?.getData(SESSION_TYPE)
  if (token && token === latestSession?.token) return { sessionId: latestSession.sessionId }
  const shellToken = data?.getData(SHELL_TYPE)
  if (shellToken && shellToken === latestShell?.token) return { shellId: latestShell.shellId }
  const newToken = data?.getData(NEW_TYPE)
  if (newToken && newToken === latestNew?.token) return { fresh: latestNew.what }
  return undefined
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
