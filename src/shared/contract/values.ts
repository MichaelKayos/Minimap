/**
 * Prüfungen, die mehrere Bereiche des Vertrags brauchen, mit Obergrenzen (A13):
 * Eine Seite, die mehr schickt, ist kaputt oder nicht die App.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { failureSchema, type Failure } from '../failure'
import { FULL_HASH } from '../git/history'
import { MAX_PANE_ID, PANE_ID } from '../pane'
import { CLI_NAME } from '../plugins/define'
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

/** Die volle ID einer Session, als Marke `SessionId` (`../brands`, architecture/102). */
export const sessionId = sessionIdSchema

// Eine lokale Kennung aus dem Direktstart belegt keine Gesprächsbindung.
// Alte Verweise bleiben lesbar, nur das Anhängen und Fortsetzen sind gesperrt.
const directTerminalId = /^agent-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export const backgroundSessionId = v.pipe(
  sessionId,
  v.check((id) => !directTerminalId.test(id))
)

/** Grenzen statt `finite`: Das Manifest kennt keine Aktion `finite`. */
export const coordinate = v.pipe(v.number(), v.minValue(-100_000), v.maxValue(100_000))
export const length = v.pipe(v.number(), v.minValue(0), v.maxValue(100_000))
/** Ein Zähler ab 0, etwa die Generation einer Gastfläche oder eines Dokuments. */
export const generation = v.pipe(v.number(), v.integer(), v.minValue(0))
/** Ein Rechteck in CSS-Pixeln, etwa die Fläche eines Gastes im Fenster. */
export const rect = v.object({ x: coordinate, y: coordinate, width: length, height: length })

/** Zählt die Oberfläche selbst hoch, um Antworten zuzuordnen. */
export const requestId = v.pipe(v.number(), v.safeInteger())

/** Der Zähler eines Stands, der als Ganzes kommt: wächst je Quelle streng (architecture/82). */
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

/** Die ID einer Erweiterung oder der Name eines ihrer Befehle: für die CLI ohne Anführungszeichen. */
export const cliName = v.pipe(v.string(), v.maxLength(64), v.regex(CLI_NAME))

/** Ein Fehler als Ergebnis (`../failure`), in Ergebnissen mehrerer Bereiche. */
export const failure = schemaOf<Failure>()(failureSchema)

/**
 * Die Felder eines Dateifehlers (`FileProblem` in `../file-problem`): Grund und
 * Eintrag, nie ein Text des Systems (reliability/09). Zum Einsetzen in ein `v.object`.
 */
export const fileProblemFields = { reason: v.picklist(FILE_REASONS), entry: v.string() }

/** Auch Kopien über contextBridge stammen aus einem anderen Realm. */
export const bytes = v.custom<Uint8Array>((value) => Object.prototype.toString.call(value) === '[object Uint8Array]')

/** Ein Pfad, relativ zur Umgebung oder voll. */
export const path = v.pipe(v.string(), v.maxLength(MAX_PATH))

/** Ein Pfad, der nicht leer sein darf. */
export const filledPath = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))

/**
 * Ein Eintrag der Umgebung, relativ zu ihr (`EntryPath` in `../brands`, architecture/101);
 * `''` ist die Umgebung selbst. Ob er wirklich drin liegt, prüft der Datei-Port.
 */
export const entry = v.pipe(path, v.brand('EntryPath'))

/** Ein voller Hash (`isFullHash`), als Muster, damit er auch im Manifest des Vertrags steht. */
export const fullHash = v.pipe(v.string(), v.regex(FULL_HASH))

/** Ein Eintrag, der nicht leer sein darf. */
export const filledEntry = v.pipe(filledPath, v.brand('EntryPath'))

/** Die ID eines Feldes im Hauptbereich (`shared/pane.ts`): Slot von Vorschau und Canvas. */
export const paneId = v.pipe(v.string(), v.maxLength(MAX_PANE_ID), v.regex(PANE_ID))
