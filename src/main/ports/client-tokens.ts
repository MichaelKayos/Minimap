/**
 * Port „Client-Tokens“ (agenten-zugriff/15, Q3): die Datei der benannten Client-Tokens fremder Clients in den
 * Nutzerdaten, Rechte 0600, nie unter dem Ordner einer Umgebung. Sie hält nur den sha256-Hash jedes Tokens, nie den
 * Klartext; den sieht der Nutzer genau einmal beim Anlegen. Was ein Eintrag bedeutet, entscheidet die Agenten-API
 * (`src/main/agent-api/callers-client-tokens.ts`); der Adapter liest und schreibt nur die Liste.
 */
import type { ClientId } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'

/** Ein Client-Token, wie es gespeichert steht. */
export interface StoredClientToken {
  readonly clientId: ClientId
  /** Der Name, den der Nutzer vergab; zwei gleichen Namens bleiben über `clientId` getrennt. */
  readonly name: string
  readonly environment: AbsolutePath
  /** sha256 des Tokens, hex. */
  readonly hash: string
  /** Die gekürzte Form zum Wiedererkennen (`shortToken`), nie mehr vom Token. */
  readonly hint: string
  /** Wann angelegt, Millisekunden seit 1970. */
  readonly createdAt: number
}

export interface ClientTokenFile {
  /**
   * Die gespeicherten Einträge; ohne Datei keine. Ungültige Einträge fallen weg. `unreadable`: Die Datei ist da, lässt
   * sich aber nicht lesen; dann darf nichts sie überschreiben.
   */
  read(): Promise<readonly StoredClientToken[] | { reason: 'unreadable' }>
  /** Ersetzt die ganze Liste. */
  write(entries: readonly StoredClientToken[]): Promise<{ ok: true } | { reason: 'write-failed' }>
}
