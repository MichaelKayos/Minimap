// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Der Filter `where` eines Abos (architecture/124): ein Objekt aus Feldern der Nutzlast, je Feld ein Wort (Gleichheit)
 * oder `{ prefix }` (der Text beginnt so; `startsWith`, ohne Pfadlogik). Alle Felder müssen passen. Er ist Daten, keine
 * Funktion: Er geht über die Prozessgrenze (`events.subscribe`), der Kern filtert damit vor dem Versand, und die
 * Workflow-Auslöser (architecture/129) nehmen denselben Filter.
 *
 * Ein Präfix gilt für Kennungen (Texte mit Marke, eigene Ereignisse `ext.<id>.*`), nicht für Wörter einer Auswahl.
 * Achtung bei `files.changed`: `folder: ''` heißt „alles neu lesen“; ein Präfix wie `{ prefix: 'src' }` lässt dieses
 * Ereignis aus.
 */
import * as v from 'valibot';
/** Ein Präfix für eine Kennung. */
export interface WherePrefix {
    readonly prefix: string;
}
/** Ein Filter als Daten, wie er über die Verbindung geht. */
export type WhereData = Readonly<Record<string, string | WherePrefix>>;
/** Der Filter, wie `events.subscribe` ihn nimmt. */
export declare const whereSchema: v.GenericSchema<unknown, WhereData>;
/** Ein Feld des Filters: eine Kennung (mit Marke oder freier Text) nimmt Text oder Präfix, eine Auswahl nur ihre Wörter. */
type WhereValue<T> = T extends string ? string extends T ? string | WherePrefix : T extends v.Brand<infer _Name> ? string | WherePrefix : T : never;
/** Der Filter für die Nutzlast `P`: jedes Feld frei; ein Feld, das `P` nicht hat, ist ein Typfehler. */
export type Where<P> = {
    readonly [K in keyof P]?: WhereValue<P[K]>;
};
/** Ob `payload` zum Filter passt; ohne Filter immer. Ein Feld, das fehlt oder kein Text ist, passt nicht. */
export declare function matchesWhere(payload: unknown, where: WhereData | undefined): boolean;
/** Ein Schlüssel je Filter, unabhängig von der Folge der Felder; ohne Filter derselbe wie für `{}`. */
export declare function whereKey(where: WhereData | undefined): string;
/**
 * Das erste Feld des Filters, das nicht zur Nutzlast `payload` (dem Schema eines Ereignisses) passt: ein Feld, das
 * sie nicht hat, ein Wort, das ihr Feld nie annimmt, oder ein Präfix auf einer Auswahl. Passt alles, `undefined`.
 */
export declare function whereProblem(payload: v.GenericSchema, where: WhereData): string | undefined;
export {};
