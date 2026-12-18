/**
 * Warum eine Datei der Umgebung nicht ging, als Daten (reliability/09): Der
 * Hauptprozess schickt den Grund des Datei-Ports und den Eintrag, nie einen
 * Text wie `"locked: <pfad>"` und nie die Meldung des Systems. Die Oberfläche
 * fasst ihn mit `fileProblemText` in Worte; das ist die eine Tabelle dafür.
 */
import type { Messages } from './i18n'

/** Die Gründe des Datei-Ports; was sie heißen, steht an `FileReason` in `main/ports/environment-files.ts`. */
export const FILE_REASONS = [
  'missing',
  'not-a-file',
  'outside',
  'too-large',
  'not-text',
  'locked',
  'changed',
  'exists',
  'denied',
  'no-space',
  'read-only',
  'failed'
] as const

export type FileReason = (typeof FILE_REASONS)[number]

/** Ein gescheiterter Aufruf mit einem der Gründe `R`. */
export interface Refused<R extends string = FileReason> {
  reason: R
}

/** Ein Dateifehler über den Vertrag: der Grund und der Eintrag, relativ zur Umgebung (bei Vorlagen der App: zu ihrem Ordner). */
export interface FileProblem {
  reason: FileReason
  entry: string
}

export const fileProblem = (reason: FileReason, entry: string): FileProblem => ({ reason, entry })

type FileTexts = Messages['failures']['file']

const reasonTexts: Readonly<Record<FileReason, (text: FileTexts) => string>> = {
  missing: (text) => text.missing,
  'not-a-file': (text) => text.notAFile,
  outside: (text) => text.outside,
  'too-large': (text) => text.tooLarge,
  'not-text': (text) => text.notText,
  locked: (text) => text.locked,
  changed: (text) => text.changed,
  exists: (text) => text.exists,
  denied: (text) => text.denied,
  'no-space': (text) => text.noSpace,
  'read-only': (text) => text.readOnly,
  failed: (text) => text.failed
}

/** Der Satz zu einem Grund, ohne Eintrag. */
export const fileReasonText = (reason: FileReason, text: FileTexts): string => reasonTexts[reason](text)

/** Der Satz zu einem Dateifehler, mit dem Eintrag; ohne Eintrag (`''`) nur der Satz. */
export const fileProblemText = ({ reason, entry }: FileProblem, text: FileTexts): string =>
  entry ? text.at(entry, fileReasonText(reason, text)) : fileReasonText(reason, text)
