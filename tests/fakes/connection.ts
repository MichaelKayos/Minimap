/**
 * Ersatz für den Port `Connection` (architecture/112): eine Verbindung für
 * Tests ohne Fenster. `fakePage` ist die eines Fensters: Sie lebt, lädt nicht
 * und ist nicht abgestürzt. `fakeConnection` ist eine ohne Fenster; `close`
 * schließt jede. `send` zeichnet jede Sendung auf. Beide bestehen die
 * Konformitätssuite `tests/connection/conformance.ts`.
 */
import * as v from 'valibot'
import { vi, type Mock } from 'vitest'
import { connectionIdSchema, type ConnectionId } from '@src/shared/brands'
import {
  windowConnectionId,
  type Connection,
  type ConnectionKind,
  type WindowConnection
} from '@src/main/ports/connection'

/** Die Kennung der Verbindung des Fensters mit der Seite `pageId`: der Besitzer seiner Terminals (architecture/112). */
export function wid(pageId: number): ConnectionId {
  return windowConnectionId(pageId)
}

export type FakePage = WindowConnection & { send: Mock<WindowConnection['send']>; close(): void }

/** Die Verbindung des Fensters mit der Seite `pageId`, mit der Kennung, die der Kern ihr gäbe. */
export function fakePage(pageId: number): FakePage {
  let closed = false
  return {
    id: windowConnectionId(pageId),
    kind: 'window',
    pageId,
    send: vi.fn<WindowConnection['send']>(),
    isClosed: () => closed,
    isCrashed: () => false,
    isLoading: () => false,
    close: () => void (closed = true)
  }
}

export type FakeConnection = Connection & {
  send: Mock<Connection['send']>
  disconnect: Mock<NonNullable<Connection['disconnect']>>
  close(): void
}

/** Eine Verbindung ohne Fenster, etwa des Erweiterungs-Hosts, mit der Kennung `id`. */
export function fakeConnection(id: string, kind: Exclude<ConnectionKind, 'window'>): FakeConnection {
  let closed = false
  return {
    id: v.parse(connectionIdSchema, id),
    kind,
    send: vi.fn<Connection['send']>(),
    isClosed: () => closed,
    // Wie der Kern über Rahmen: Getrennt ist die Verbindung zu (erweiterungen/15).
    disconnect: vi.fn<NonNullable<Connection['disconnect']>>(() => void (closed = true)),
    close: () => void (closed = true)
  }
}
