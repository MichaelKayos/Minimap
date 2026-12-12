/**
 * Prüfungen, die mehrere Bereiche des Vertrags brauchen, mit Obergrenzen (A13):
 * Eine Seite, die mehr schickt, ist kaputt oder nicht die App.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { failureSchema, type Failure } from '../failure'
import { MAX_PANE_ID, PANE_ID } from '../pane'
import { FILE_REASONS } from '../file-problem'
import type { TerminalSize } from '../terminal'
import { schemaOf } from './define'

/** So viele Zeichen gehen höchstens auf einmal in ein Terminal, auch beim Einfügen. */
export const MAX_TERMINAL_TEXT = 1_000_000
/** Die erste Nachricht einer neuen Session. */
export const MAX_PROMPT = 100_000
/** Name oder Titel einer Session. */
export const MAX_NAME = 1_000
/** Ein Pfad, wie ihn Windows und macOS höchstens kennen, mit Luft. */
export const MAX_PATH = 4_096
/** So viele Ordner zeigt der Explorer höchstens auf einmal. */
export const MAX_SHOWN_FOLDERS = 10_000
/** Spalten oder Zeilen eines Terminals. */
export const MAX_CELLS = 1_000

/** Die volle ID einer Session, als Marke `SessionId` (`../brands`, technik/186). */
export const sessionId = sessionIdSchema

/** Zählt die Oberfläche selbst hoch, um Antworten zuzuordnen. */
export const requestId = v.pipe(v.number(), v.safeInteger())

/** Der Zähler eines Stands, der als Ganzes kommt: wächst je Quelle streng (technik/149). */
export const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/** Eine Anzahl von Spalten oder Zeilen. */
const count = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_CELLS))

/** Eine Stelle ab 0, etwa der Cursor. */
export const index = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_CELLS))

/** Die Größe eines Terminals. */
export const size = schemaOf<TerminalSize>()(v.object({ cols: count, rows: count }))

/** Text für ein Terminal oder die Zwischenablage. */
export const terminalText = v.pipe(v.string(), v.maxLength(MAX_TERMINAL_TEXT))

/** Die erste Nachricht einer neuen Session. */
export const prompt = v.pipe(v.string(), v.maxLength(MAX_PROMPT))

/** Name oder Titel einer Session. */
export const name = v.pipe(v.string(), v.maxLength(MAX_NAME))

/** Ein Fehler als Ergebnis (`../failure`), in Ergebnissen mehrerer Bereiche. */
export const failure = schemaOf<Failure>()(failureSchema)

/**
 * Die Felder eines Dateifehlers (`FileProblem` in `../file-problem`): Grund und
 * Eintrag, nie ein Text des Systems (technik/164). Zum Einsetzen in ein `v.object`.
 */
export const fileProblemFields = { reason: v.picklist(FILE_REASONS), entry: v.string() }

/**
 * Bytes in einem Ergebnis, etwa ein Bild. Erkannt am Typ-Kennzeichen, nicht
 * mit `instanceof`: Eine Kopie über eine Grenze (`contextBridge`, `structuredClone`
 * in happy-dom) kommt aus einem anderen Realm. Und `v.instance(Uint8Array)`
 * hieße im Typ `Uint8Array<ArrayBuffer>`, nicht jede Art von Puffer.
 */
export const bytes = v.custom<Uint8Array>((value) => Object.prototype.toString.call(value) === '[object Uint8Array]')

/** Ein Pfad, relativ zur Umgebung oder voll. */
export const path = v.pipe(v.string(), v.maxLength(MAX_PATH))

/** Ein Pfad, der nicht leer sein darf. */
export const filledPath = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))

/**
 * Ein Eintrag der Umgebung, relativ zu ihr (`EntryPath` in `../brands`, technik/185);
 * `''` ist die Umgebung selbst. Ob er wirklich drin liegt, prüft der Datei-Port.
 */
export const entry = v.pipe(path, v.brand('EntryPath'))

/** Ein Eintrag, der nicht leer sein darf. */
export const filledEntry = v.pipe(filledPath, v.brand('EntryPath'))

/** Die ID eines Feldes im Hauptbereich (`shared/pane.ts`): Slot von Vorschau und Canvas. */
export const paneId = v.pipe(v.string(), v.maxLength(MAX_PANE_ID), v.regex(PANE_ID))
