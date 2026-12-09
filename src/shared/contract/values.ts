/**
 * Prüfungen, die mehrere Bereiche des Vertrags brauchen, mit Obergrenzen (A13):
 * Eine Seite, die mehr schickt, ist kaputt oder nicht die App.
 */
import * as v from 'valibot'
import { MAX_PANE_ID, PANE_ID } from '../pane'
import type { TerminalSize } from '../terminal'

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

/** Die volle ID einer Session. */
export const sessionId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Zählt die Oberfläche selbst hoch, um Antworten zuzuordnen. */
export const requestId = v.pipe(v.number(), v.safeInteger())

/** Eine Anzahl von Spalten oder Zeilen. */
const count = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_CELLS))

/** Eine Stelle ab 0, etwa der Cursor. */
export const index = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_CELLS))

/** Die Größe eines Terminals. */
export const size = v.object({ cols: count, rows: count }) satisfies v.GenericSchema<TerminalSize>

/** Text für ein Terminal oder die Zwischenablage. */
export const terminalText = v.pipe(v.string(), v.maxLength(MAX_TERMINAL_TEXT))

/** Die erste Nachricht einer neuen Session. */
export const prompt = v.pipe(v.string(), v.maxLength(MAX_PROMPT))

/** Name oder Titel einer Session. */
export const name = v.pipe(v.string(), v.maxLength(MAX_NAME))

/** Ein Pfad, relativ zur Umgebung oder voll. */
export const path = v.pipe(v.string(), v.maxLength(MAX_PATH))

/** Ein Pfad, der nicht leer sein darf. */
export const filledPath = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))

/** Die ID eines Feldes im Hauptbereich (`shared/pane.ts`): Slot von Vorschau und Canvas. */
export const paneId = v.pipe(v.string(), v.maxLength(MAX_PANE_ID), v.regex(PANE_ID))
