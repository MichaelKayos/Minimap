/**
 * Port „Verbindungen über Rahmen“ (architecture/114, ADR 0024): die zweite
 * Naht des Routers neben `RouterIpc` (`./app-shell`). Ein Adapter meldet jede
 * Verbindung an, die sich öffnet, mit einem geordneten Strom von Rahmen
 * (`shared/contract/frames.ts`). Den Strom liest der Router
 * (`Router.serve`, `ipc/frame-server.ts`): `hello` prüfen, Anfragen und
 * Nachrichten in der Reihenfolge des Eingangs, Ereignisse und Antworten in
 * der Reihenfolge, in der sie entstehen.
 *
 * Die Berechtigung ist der Strom selbst: Ein Adapter meldet nur Verbindungen
 * an, die er selbst hergestellt hat (beim Erweiterungs-Host das Kanalpaar,
 * architecture/115). Fenster kommen nicht hierüber, sie bleiben bei `RouterIpc`.
 */
import type { FrameStream, ServerFrame } from '../../shared/contract/frames'
import type { ConnectionKind } from './connection'
import type { Disposable } from './disposable'

/** Eine Verbindung, die sich geöffnet hat: ihre Art und die Seite des Kerns am Strom. */
export interface OpenedStream extends FrameStream<ServerFrame> {
  readonly kind: Exclude<ConnectionKind, 'window'>
  /**
   * Die Verbindung der Kern-Erweiterungen im Prozess (erweiterungen/19, `adapters/electron/core-connection.ts`): Art
   * `extension-host` wie der Host, aber nie getrennt und nie mit dem Host verwechselt (`Connection.core`).
   */
  readonly core?: true
}

export interface ConnectionIpc {
  /** `listener` bekommt jede Verbindung, die sich ab jetzt öffnet, einmal. */
  onConnection(listener: (stream: OpenedStream) => void): Disposable
}
