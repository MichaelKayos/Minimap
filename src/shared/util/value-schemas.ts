import * as v from 'valibot'
import { MAX_PANE_ID, PANE_ID } from '../pane'
/** Ein Pfad, wie ihn Windows und macOS höchstens kennen, mit Luft. */
export const MAX_PATH = 4_096
/** Zählt die Oberfläche selbst hoch, um Antworten zuzuordnen. */
export const requestId = v.pipe(v.number(), v.safeInteger())

/** Der Zähler eines Stands, der als Ganzes kommt: wächst je Quelle streng (architecture/82). */
export const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
/** Ein Pfad, relativ zur Umgebung oder voll. */
export const path = v.pipe(v.string(), v.maxLength(MAX_PATH))

/** Ein Pfad, der nicht leer sein darf. */
export const filledPath = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))

/**
 * Ein Eintrag der Umgebung, relativ zu ihr (`EntryPath` in `../brands`, architecture/101);
 * `''` ist die Umgebung selbst. Ob er wirklich drin liegt, prüft der Datei-Port.
 */
export const entry = v.pipe(path, v.brand('EntryPath'))

/** Ein Eintrag, der nicht leer sein darf. */
export const filledEntry = v.pipe(filledPath, v.brand('EntryPath'))

/** Die ID eines Feldes im Hauptbereich (`shared/pane.ts`): Slot von Vorschau und Canvas. */
export const paneId = v.pipe(v.string(), v.maxLength(MAX_PANE_ID), v.regex(PANE_ID))
