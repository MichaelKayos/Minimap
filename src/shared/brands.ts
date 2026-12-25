/**
 * Marken für Pfade (architecture/101, architecture/103): Ein `string`, das der Übersetzer nicht mit
 * einem anderen verwechselt. Eine Marke aus einem `string` entsteht nur an den
 * Rändern: in den Schemas für gespeicherte oder fremde Daten (`v.brand` mit
 * demselben Namen, `entry` in `contract/values.ts`), in den Adaptern und dort,
 * wo das System einen Pfad liefert (`realpath` beim Öffnen der Umgebung, die
 * Ordner der App in `host/app-files.ts`). Die Zeile `brandFromString` in
 * `allowedCalls` (`eslint.config.js`) begrenzt `entryPath` und `absolutePath`
 * auf diese Orte. Überall sonst verlängert `childEntry` einen schon markierten
 * Eintrag. Ein `as` für eine Marke gibt es nur in den Funktionen dieser Datei.
 * `SessionId` (architecture/102) entsteht nur über ihr Schema: `sessionIdSchema` beim
 * Lesen, `sessionIdFrom` für einen einzelnen Wert; beide prüfen, keines castet.
 * `AttachId` mit `attachIdFrom` steht in `claude/claude-cli.ts`. `TerminalId`
 * (terminal/77) vergibt nur der Kern (`terminalIdOf` in `main/terminal/terminal-ids.ts`);
 * die Oberfläche bekommt sie über den Vertrag und liest sie über ihr Schema.
 * `ConnectionId` (architecture/112) vergibt ebenso nur der Kern (`windowConnectionId`
 * in `main/ports/connection.ts`).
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
 * (architecture/102). Sessions, Terminal und Board führen sie nur als Marke.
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

/**
 * Die Kennung eines Terminals jeder Art (`attach`, `start`, `direct`, `shell`;
 * ADR 0026 Q37): Unter ihr laufen `terminal.write`, `resize`, `ack`, `close`,
 * `data` und `exit`. Der Kern vergibt sie beim Öffnen und meldet sie mit
 * `terminal.opened`; sie gilt, solange das Terminal lebt, auch über das
 * Neuladen des Fensters. Für die Oberfläche ist sie ohne Bedeutung.
 */
export const terminalIdSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64), v.brand('TerminalId'))
export type TerminalId = v.InferOutput<typeof terminalIdSchema>

/**
 * Die Kennung einer Verbindung zum Kern (architecture/112, ADR 0024): eines
 * Fensters, später des Erweiterungs-Hosts oder eines lokalen Clients. Der Kern
 * vergibt sie, kein Client wählt sie; nach ihr hängt der Besitz am Bereich der
 * Verbindung (`main/page/connection-scope.ts`).
 */
export const connectionIdSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64), v.brand('ConnectionId'))
export type ConnectionId = v.InferOutput<typeof connectionIdSchema>

/**
 * Die Kennung eines Ereignisses des Kerns (erweiterungen/14, ADR 0027):
 * `<startkennung>:<nummer>`, fortlaufend je Start der App. Nur der Sink
 * (`main/page/event-sink.ts`) vergibt sie; dieselbe Form dient dem Journal
 * (erweiterungen/15) als Cursor.
 */
export const eventIdSchema = v.pipe(v.string(), v.maxLength(64), v.regex(/^[a-z0-9]+:[1-9]\d*$/), v.brand('EventId'))
export type EventId = v.InferOutput<typeof eventIdSchema>

/** Die `number`-te Kennung des Starts `boot`; wirft bei einer Startkennung außerhalb der Form. */
export function eventIdOf(boot: string, number: number): EventId {
  return v.parse(eventIdSchema, `${boot}:${number}`)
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

/** Ein Pfad aus gespeicherten oder fremden Daten. Ob er voll ist und wohin er zeigt, prüft, wer ihn benutzt. */
export const absolutePathSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))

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
