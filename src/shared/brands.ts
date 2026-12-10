/**
 * Marken für Pfade (technik/185, 187): Ein `string`, das der Übersetzer nicht mit
 * einem anderen verwechselt. Eine Marke aus einem `string` entsteht nur an den
 * Rändern: in den Schemas für gespeicherte oder fremde Daten (`v.brand` mit
 * demselben Namen, `entry` in `contract/values.ts`), in den Adaptern und dort,
 * wo das System einen Pfad liefert (`realpath` beim Öffnen der Umgebung, die
 * Ordner der App in `host/app-files.ts`). Die Zeile `brandFromString` in
 * `allowedCalls` (`eslint.config.js`) begrenzt `entryPath` und `absolutePath`
 * auf diese Orte. Überall sonst verlängert `childEntry` einen schon markierten
 * Eintrag. Ein `as` für eine Marke gibt es nur in den Funktionen dieser Datei.
 * `SessionId` (technik/186) entsteht nur über ihr Schema: `sessionIdSchema` beim
 * Lesen, `sessionIdFrom` für einen einzelnen Wert; beide prüfen, keines castet.
 * `AttachId` mit `attachIdFrom` steht in `claude/claude-cli.ts`.
 *
 * - `EntryPath`: ein Eintrag der Umgebung, relativ zu ihr, mit `/`; `''` ist die Umgebung selbst.
 *   Ob er wirklich in der Umgebung liegt, prüft der Datei-Port bei jedem Aufruf.
 * - `AbsolutePath`: ein voller Pfad, so wie das System ihn liefert (`realpath`,
 *   `path.resolve`), ohne eigene Schreibweise: Groß- und Kleinschreibung und
 *   Trenner bleiben, wie sie sind. Vergleiche gehen über `path-containment.ts`.
 */
import * as v from 'valibot'

export type EntryPath = string & v.Brand<'EntryPath'>
export type AbsolutePath = string & v.Brand<'AbsolutePath'>

/**
 * Die volle ID einer Session, wie `claude agents` und die Transkripte sie nennen
 * (technik/186). Sessions, Terminal und Board führen sie nur als Marke.
 */
export const sessionIdSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200), v.brand('SessionId'))
export type SessionId = v.InferOutput<typeof sessionIdSchema>

/**
 * Eine ID aus fremden oder gespeicherten Daten, geprüft über das Schema;
 * `undefined`, wenn sie keine ist. Kein `as`: Die Marke setzt das Schema.
 */
export function sessionIdFrom(value: unknown): SessionId | undefined {
  const read = v.safeParse(sessionIdSchema, value)
  return read.success ? read.output : undefined
}

/** Die Umgebung selbst als Eintrag; der Anfang jedes festen Pfads der App (`childEntry(ROOT_ENTRY, '.minimap')`). */
export const ROOT_ENTRY = '' as EntryPath

/**
 * Ein Eintrag aus Teilen, die selbst relativ zur Umgebung sind. Nur an den
 * Rändern (`brandFromString`); sonst gilt `childEntry`. Leere Teile fallen weg;
 * ohne Teile ist es die Umgebung selbst.
 */
export function entryPath(...parts: string[]): EntryPath {
  return parts.filter(Boolean).join('/') as EntryPath
}

/** Ein voller Pfad, den eben das System geliefert hat (`realpath`, ein Dialog, die Ordner der App). Nur an den Rändern. */
export function absolutePath(fromSystem: string): AbsolutePath {
  return fromSystem as AbsolutePath
}

/** Ein einzelner Name in einem Ordner: nicht leer, nicht `.` oder `..`, ohne `/` und `\`. */
const isName = (name: string): boolean => name !== '' && name !== '.' && name !== '..' && !/[\\/]/.test(name)

/**
 * Ein fester Name, den schon der Übersetzer als Namen erkennt: ein Literal ohne
 * `/` und `\`, nicht leer, nicht `.` oder `..`. Ein `string` aus einer Variable
 * ist keiner; für ihn gilt die zweite Form von `childEntry`.
 */
type FixedName<N extends string> = string extends N
  ? never
  : N extends '' | '.' | '..' | `${string}/${string}` | `${string}\\${string}`
    ? never
    : N

/**
 * Der Eintrag `names` unter `base`, einem schon markierten Eintrag. Jeder Name
 * ist genau eine Stufe: Ein Name mit `/` oder `\`, `.`, `..` oder ein leerer
 * ergibt `undefined` (wie `relativePath`), kein Wurf. Sind alle Namen feste
 * Texte (`'spec.md'`, `TICKET_ASSETS`), prüft sie schon der Übersetzer, und
 * das Ergebnis ist immer ein Eintrag.
 */
export function childEntry<const N extends readonly string[]>(
  base: EntryPath,
  ...names: N & { [K in keyof N]: FixedName<N[K]> }
): EntryPath
export function childEntry(base: EntryPath, ...names: readonly string[]): EntryPath | undefined
export function childEntry(base: EntryPath, ...names: readonly string[]): EntryPath | undefined {
  if (!names.every(isName)) return undefined
  return [base, ...names].filter(Boolean).join('/') as EntryPath
}
