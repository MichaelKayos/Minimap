/**
 * Marken für IDs und Pfade (technik/185): Ein `string`, das der Übersetzer
 * nicht mit einem anderen verwechselt. Eine Marke entsteht nur hier, in den
 * Schemas des Vertrags (`v.brand` mit denselben Namen, `contract/values.ts`)
 * und an den Rändern der Ports; ein `as` für eine Marke gibt es nur in den
 * Funktionen dieser Datei.
 *
 * - `SessionId`: die volle ID einer Session, wie sie `claude agents` und die Transkripte nennen.
 * - `AttachId`: die kurze ID für `claude attach`, `stop` und `rm`. Wer sie hat, hat sie geprüft.
 * - `EntryPath`: ein Eintrag der Umgebung, relativ zu ihr, mit `/`; `''` ist die Umgebung selbst.
 *   Ob er wirklich in der Umgebung liegt, prüft der Datei-Port bei jedem Aufruf.
 * - `AbsolutePath`: ein voller Pfad, so wie das System ihn liefert (`realpath`,
 *   `path.resolve`), ohne eigene Schreibweise: Groß- und Kleinschreibung und
 *   Trenner bleiben, wie sie sind. Vergleiche gehen über `path-containment.ts`.
 */
import type * as v from 'valibot'

export type EntryPath = string & v.Brand<'EntryPath'>
export type AbsolutePath = string & v.Brand<'AbsolutePath'>

/**
 * Ein Eintrag aus Teilen, die selbst relativ zur Umgebung sind (Namen aus
 * `list`, feste Pfade der App, ein Ordner und ein Name). Leere Teile fallen
 * weg; ohne Teile ist es die Umgebung selbst.
 */
export function entryPath(...parts: string[]): EntryPath {
  return parts.filter(Boolean).join('/') as EntryPath
}

/** Ein voller Pfad, den eben das System geliefert hat (`realpath`, `path.resolve`, ein Dialog). */
export function absolutePath(fromSystem: string): AbsolutePath {
  return fromSystem as AbsolutePath
}
