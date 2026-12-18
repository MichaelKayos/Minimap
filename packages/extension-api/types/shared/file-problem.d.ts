// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Warum eine Datei der Umgebung nicht ging, als Daten (reliability/09): Der
 * Hauptprozess schickt den Grund des Datei-Ports und den Eintrag, nie einen
 * Text wie `"locked: <pfad>"` und nie die Meldung des Systems. Die Oberfläche
 * fasst ihn mit `fileProblemText` in Worte; das ist die eine Tabelle dafür.
 */
import type { Messages } from './i18n';
/** Die Gründe des Datei-Ports; was sie heißen, steht an `FileReason` in `main/ports/environment-files.ts`. */
export declare const FILE_REASONS: readonly ["missing", "not-a-file", "outside", "too-large", "not-text", "locked", "changed", "exists", "denied", "no-space", "read-only", "failed"];
export type FileReason = (typeof FILE_REASONS)[number];
/** Ein gescheiterter Aufruf mit einem der Gründe `R`. */
export interface Refused<R extends string = FileReason> {
    reason: R;
}
/** Ein Dateifehler über den Vertrag: der Grund und der Eintrag, relativ zur Umgebung (bei Vorlagen der App: zu ihrem Ordner). */
export interface FileProblem {
    reason: FileReason;
    entry: string;
}
export declare const fileProblem: (reason: FileReason, entry: string) => FileProblem;
type FileTexts = Messages['failures']['file'];
/** Der Satz zu einem Grund, ohne Eintrag. */
export declare const fileReasonText: (reason: FileReason, text: FileTexts) => string;
/** Der Satz zu einem Dateifehler, mit dem Eintrag; ohne Eintrag (`''`) nur der Satz. */
export declare const fileProblemText: ({ reason, entry }: FileProblem, text: FileTexts) => string;
export {};
