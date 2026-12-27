/**
 * Gespeicherte Whiteboards zwischen Oberfläche und Hauptprozess (app-whiteboards/05, 06): die Datei, die Seite, zu der
 * eines gehört, wohin gespeichert wird und warum etwas nicht ging. Nur Daten; das Format der Datei steht in `file.ts`.
 */
import type { EntryPath } from '../brands'
import { FILE_REASONS } from '../file-problem'
import type { Board } from './board'
import type { WhiteboardView } from './view'

/**
 * Die Seite, zu der ein Whiteboard gehört. `view`: womit die App nach einem Neustart dorthin findet; sie fehlt bei
 * einer Seite, die einen Neustart nicht übersteht (etwa ein Terminal) oder außerhalb der Umgebung liegt.
 */
export interface WhiteboardPage {
  title: string
  view?: WhiteboardView
}

/** Eine gespeicherte Datei; `version`: das Kennzeichen des gelesenen Stands. */
export interface WhiteboardFile {
  path: EntryPath
  name: string
  version: string
}

/** Wo eine Datei liegt: `folder` nur, wenn es nicht der Speicherort ist; `''` ist die Umgebung selbst. */
interface Placed {
  folder?: string
}

/** Der gemeinsame Stand nach fremden Änderungen; `cards`: wie viele Knoten nur der Editor zeigt. */
export interface MergedBoard {
  board: Board
  cards?: number
}

/** Eine geschriebene Datei. `merged` nur, wenn sie außen geändert war: Das steht jetzt darin. */
export interface SavedWhiteboard extends WhiteboardFile {
  merged?: MergedBoard
}

export interface ListedWhiteboard extends WhiteboardFile, Placed {
  page?: WhiteboardPage
}

/** Ein gelesenes Whiteboard; `cards`: wie viele seiner Knoten nur der Editor zeigt, ohne solche fehlt es. */
export interface OpenedWhiteboard {
  file: ListedWhiteboard
  board: Board
  cards?: number
}

/** Eine `.canvas`, die sich nicht als Whiteboard lesen lässt. Es gibt sie, sie ist nicht gelöscht. */
export interface UnreadableWhiteboard extends Placed {
  path: EntryPath
  name: string
  reason: WhiteboardReason
}

/** Alles am Speicherort oder im ganzen Projekt, nach Pfad; `truncated`: Die Suche im Projekt fand nicht alles. */
export interface WhiteboardList {
  files: ListedWhiteboard[]
  unreadable: UnreadableWhiteboard[]
  truncated?: true
}

/**
 * Wohin gespeichert wird.
 * - `new`: eine neue Datei mit diesem Namen; gibt es ihn schon, `exists`.
 * - `page`: eine neue Datei mit dem Namen der Seite; ist er vergeben, zählt er weiter.
 * - `file`: die Datei `path`, solange sie noch `version` ist, sonst `changed`. Mit `base`, dem zuletzt gelesenen oder
 *   geschriebenen Stand, kommen beide Seiten zusammen; `changed` heißt dann: Konflikt am selben Eintrag, unlesbar oder
 *   gelöscht. `version` `null` überschreibt nach Rückfrage, mit `base` nur, was strittig ist.
 */
export type WhiteboardTarget =
  | { kind: 'new'; name: string }
  | { kind: 'page'; page: WhiteboardPage }
  | { kind: 'file'; path: EntryPath; version: string | null; base?: Board; page?: WhiteboardPage }

export interface WhiteboardSave {
  board: Board
  target: WhiteboardTarget
}

export const WHITEBOARD_REASONS = [
  ...FILE_REASONS,
  'folder-not-open',
  'invalid-name',
  'not-a-whiteboard',
  'newer-version'
] as const
export type WhiteboardReason = (typeof WHITEBOARD_REASONS)[number]
