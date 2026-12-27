// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/** Was eine Prüfung nach Standard Schema liefert. */
type StandardResult<T> = {
    readonly value: T;
    readonly issues?: undefined;
} | {
    readonly issues: readonly unknown[];
};
/** Ein Schema nach Standard Schema (https://standardschema.dev), wie Valibot es ab 1.0 anbietet. */
export interface StandardSchema<T = unknown> {
    readonly '~standard': {
        readonly version: 1;
        readonly vendor: string;
        validate(value: unknown): StandardResult<T> | Promise<StandardResult<T>>;
    };
}
/** Ein Eintrag des eigenen Vertrags: `name` (wie ein Befehl, für die CLI), Schemas für Eingabe und Ausgabe. */
export interface ExtensionEntry<I = unknown, O = unknown> {
    readonly name: string;
    readonly input: StandardSchema<I>;
    readonly output: StandardSchema<O>;
}
/**
 * Warum ein Aufruf nicht ging: Eingabe oder Ausgabe passten nicht zum Schema, den Eintrag gibt es nicht, der
 * Haupt-Teil läuft nicht (aus, abgesicherter Start, kein Host, im Haupt-Teil selbst), lädt nicht, sein Handler warf,
 * oder er antwortete nicht in der Frist.
 */
export declare const CALL_REASONS: readonly ["invalid-input", "invalid-output", "unknown-entry", "not-running", "load-failed", "failed", "timeout"];
export type CallReason = (typeof CALL_REASONS)[number];
/** Der Wert, wenn er zum Schema passt; sonst `undefined`, auch wenn das Schema selbst scheitert. */
export declare function checked<T>(schema: StandardSchema<T>, value: unknown): Promise<{
    value: T;
} | undefined>;
/** Der Kanal eines Eintrags: `ext.<id>.<name>`. */
export declare const extChannel: (id: string, name: string) => string;
/** Kennung und Name aus einem Kanal `ext.<id>.<name>`; für alles andere `undefined`. */
export declare function channelOf(channel: string): {
    id: string;
    name: string;
} | undefined;
export {};
