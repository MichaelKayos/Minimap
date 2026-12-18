// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
import * as v from 'valibot';
/**
 * Ein Fehler als Ergebnis: eine Art, nach der die Oberfläche entscheidet, und
 * eine Meldung, die sie nur zeigt.
 */
export interface Failure {
    kind: FailureKind;
    message: string;
}
/** Jede Art eines Fehlers, einmal; `FailureKind` und `failureSchema` (auch im Vertrag, `contract/values.ts`) kommen daraus. */
declare const FAILURE_KINDS: readonly ["workspace-trust", "bypass-disclaimer", "ended-in-terminal", "not-started", "cli-failed", "unclear-start", "invalid-input", "refused", "busy", "elsewhere", "not-running", "gone", "not-ready", "preparation-failed", "setup-approval", "worktree-incomplete", "worktree-cancelled", "preparation-cancelled", "unexpected"];
export type FailureKind = (typeof FAILURE_KINDS)[number];
/** Für einen Fehler ohne bekannte Art, auch eine abgelehnte Anfrage. */
export declare function unexpected(error: unknown): Failure;
/**
 * Hilft ein Start im Terminal der App? Dort fragt Claude Code selbst nach der
 * Bestätigung, die über Pipes fehlt.
 */
export declare function confirmsInTerminal(failure: Failure): boolean;
/**
 * Lässt sich trotzdem starten? Nur nach einer gescheiterten oder
 * abgebrochenen Vorbereitung (worktree-management/19) oder vor nicht
 * zugelassenen Befehlen (Q34); der Worktree steht.
 */
export declare function startsAnyway(failure: Failure): boolean;
/** Ein Fehler, dessen Art feststeht. `failureOf` macht daraus ein Ergebnis. */
export declare class Failed extends Error {
    readonly failure: Failure;
    constructor(kindOrFailure: FailureKind | Failure, message?: string);
}
/**
 * Ein Fehler als Daten, nur mit einer bekannten Art: für die markierte Meldung
 * aus dem Hauptprozess und als Schema `failure` des Vertrags (`contract/values.ts`).
 */
export declare const failureSchema: v.ObjectSchema<{
    readonly kind: v.PicklistSchema<readonly ["workspace-trust", "bypass-disclaimer", "ended-in-terminal", "not-started", "cli-failed", "unclear-start", "invalid-input", "refused", "busy", "elsewhere", "not-running", "gone", "not-ready", "preparation-failed", "setup-approval", "worktree-incomplete", "worktree-cancelled", "preparation-cancelled", "unexpected"], undefined>;
    readonly message: v.StringSchema<undefined>;
}, undefined>;
/** Der Fehler, mit dem eine Anfrage über IPC ablehnt: immer markiert, ohne Art als `unexpected`. */
export declare function ipcError(error: unknown): Error;
/**
 * Der markierte Fehler aus dem Hauptprozess, wie ihn ein `Transport` liefert:
 * die Markierung am Anfang der Meldung, ohne Vorsatz (Zusage am Typ
 * `Transport` in `contract/client.ts`). Ohne Markierung oder mit unbekannter
 * Art `undefined`: ein fremder Fehler oder keiner.
 */
export declare function remoteFailure(error: unknown): Failure | undefined;
export declare function failureOf(error: unknown): Failure;
/**
 * Der Fehler als Ergebnis, mit seiner Art (reliability/09): eine markierte
 * Ablehnung aus dem Hauptprozess (`remoteFailure`) oder ein `Failed` behält
 * sie, alles andere ist `unexpected`. Ist eine Ablehnung ohne Art,
 * ersetzt `unexpectedText` ihren rohen Text, etwa durch einen allgemeinen
 * Satz: Den rohen Text hat der Router protokolliert.
 */
export declare function failureFrom(error: unknown, unexpectedText?: string): Failure;
export {};
