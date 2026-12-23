/**
 * Port „Verbindung“ (architecture/112, ADR 0024): der Absender jeder Route.
 * Ein Fenster ist eine Verbindung; später kommen der Erweiterungs-Host und ein
 * lokaler Client dazu. Der Kern vergibt die `id`; Terminals, Abos, Vorschau,
 * der Bereich aus `scopeOf` und die Grenzen je Absender gehören einer
 * Verbindung nach dieser `id` (`page/connection-scope.ts`). Eine Hülle je
 * Aufruf ändert daran nichts.
 *
 * Was nur ein Fenster kann (Fokus, Kontextmenü, Systemdialog, Zwischenablage,
 * Browser des Studios, Terminals), nimmt `WindowConnection`: Eine Route, die
 * mehr annimmt, als sie bekommt, scheitert beim Übersetzen.
 */
import * as v from 'valibot'
import { connectionIdSchema, type ConnectionId } from '../../shared/brands'
import type { ClientKind } from '../../shared/contract/define'

/** Die Arten von Verbindungen (ADR 0024), aus dem Vertrag: heute gibt es nur Fenster. */
export type ConnectionKind = ClientKind

export interface Connection {
  readonly id: ConnectionId
  readonly kind: ConnectionKind
  /** Roh; typisiert sendet nur `publish(connection, entry, value)`. */
  send(channel: string, value: unknown): void
  /** Geschlossen: Die Verbindung bekommt nichts mehr, ihr Bereich ist zu Ende. */
  isClosed(): boolean
  /**
   * Trennt die Verbindung vom Kern aus, mit Grund (erweiterungen/15): nur
   * Verbindungen über Rahmen. Ein Fenster hat es nicht; es bleibt, bis es schließt.
   */
  disconnect?(reason: 'slow-consumer'): void
  /**
   * Die Verbindung der Kern-Erweiterungen im Prozess (erweiterungen/19): Art `extension-host`, damit ihre API v1 dieselben
   * Routen nimmt wie der Host, aber nicht der Host. Sie hat kein `disconnect` (wie ein Fenster, Frage 3 dort): Ein
   * langsamer Handler eines Kern-Haupt-Teils ist ein Programmierfehler, kein Grund zum Trennen.
   */
  readonly core?: true
}

/**
 * Die Verbindung eines Fensters: seine Seite. `pageId` ist die Nummer der Seite
 * (unter Electron die von `WebContents`, unter Tauri das Label des Fensters);
 * nach ihr findet das Fenster-Register das Fenster. Der Bereich aus `scopeOf`
 * gilt für den aktuellen Seitenaufruf.
 */
export interface WindowConnection extends Connection {
  readonly kind: 'window'
  readonly pageId: number
  isCrashed(): boolean
  isLoading(): boolean
}

/**
 * Die Verbindung einer der Arten `Kind`, wie der Router sie einem Handler gibt
 * (architecture/113): `window` ist eine `WindowConnection`, jede andere Art nur
 * eine `Connection` dieser Art. Ein Eintrag ohne `clients` gibt so seinem
 * Handler eine `WindowConnection`.
 */
export type ConnectionOf<Kind extends ConnectionKind> = Kind extends 'window'
  ? WindowConnection
  : Connection & { readonly kind: Kind }

/** Die Kennung der Verbindung der Seite `pageId`; vergeben nur hier, im Kern. */
export function windowConnectionId(pageId: number): ConnectionId {
  return v.parse(connectionIdSchema, `window-${pageId}`)
}

/**
 * Die Kennung der `n`-ten Verbindung der Art `kind` über Rahmen (architecture/114); vergeben nur im Kern. Die der
 * Kern-Erweiterungen heißt `core-<n>`: Sie zählt in einem eigenen `serve` und träfe sonst die des Hosts.
 */
export function streamConnectionId(kind: Exclude<ConnectionKind, 'window'> | 'core', n: number): ConnectionId {
  return v.parse(connectionIdSchema, `${kind}-${n}`)
}
