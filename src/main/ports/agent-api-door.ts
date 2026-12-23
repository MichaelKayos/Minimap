/**
 * Port „Lokale Tür der Agenten-API“ (agenten-zugriff/16, Nachtrag zu ADR 0024): eine Verbindung nur für den eigenen
 * Nutzer, über die die CLI `minimap` mit der laufenden App spricht, Zeile für Zeile JSON. Beide Seiten stehen hier:
 * `AgentDoorHost` lauscht in der App, `AgentDoorClient` fragt aus der CLI. Was eine Zeile bedeutet, entscheidet die
 * Tür in `src/main/agent-api/door.ts`; der Adapter (`src/main/adapters/agent-api-door/`) trägt nur Zeilen.
 *
 * Zusagen (Konformitätssuite `tests/agent-door/conformance.ts`):
 * - Die Antworten einer Verbindung gehen in der Reihenfolge der Anfragen zurück.
 * - Eine Zeile, die kein JSON ist, kommt als `undefined` bei `answer` an; eine zu lange beendet die Verbindung.
 * - Lauscht keine App (nie geöffnet, beendet, abgestürzt), antwortet der Client sofort `app-not-running`. Er startet
 *   nie die App.
 */
import type { AgentDoorClosedReason } from '../../shared/agent-api/door-state'
import type { Refused } from '../../shared/file-problem'
import type { Disposable } from './disposable'

/** Was die Tür mit einer gelesenen Zeile tut: ihre Antwort als Objekt, das als Zeile zurückgeht. */
export type AgentDoorAnswer = (frame: unknown) => Promise<object>

/** Die Tür, solange sie lauscht. `address`: wie die CLI sie erreicht (Pipe oder Socket). */
export interface AgentDoorListener extends Disposable {
  readonly address: string
}

export interface AgentDoorHost {
  /**
   * Die neue, zufällige Adresse dieses Hosts, schon bevor er lauscht: Sessions, die vor dem Öffnen starten, bekommen
   * sie so auch (`MINIMAP_AGENT_DOOR`); bis die Tür lauscht, antwortet der Client dort `app-not-running`.
   */
  readonly address: string
  /**
   * Lauscht unter `address` (einmal je Host) und schreibt sie in die Datei der Tür (Ordner 0700, Datei 0600 in den
   * Nutzerdaten); `dispose` schließt die Tür und löscht die Datei. Scheitert ein Schritt, bleibt die Tür zu, mit dem
   * Grund (`AgentDoorClosedReason`), den Einstellungen › MCP-Server als Wort zeigen.
   */
  open(answer: AgentDoorAnswer): Promise<AgentDoorListener | Refused<AgentDoorClosedReason>>
}

/** Warum der Client keine Antwort hat: keine App da, oder die App antwortete nicht in der Frist. */
type AgentDoorClientReason = 'app-not-running' | 'no-answer'

export interface AgentDoorClient {
  /** Schickt eine Zeile und liest die eine Antwort; was sie bedeutet, prüft der Aufrufer. */
  ask(frame: object): Promise<{ reply: unknown } | Refused<AgentDoorClientReason>>
}
