/**
 * Port „Pakete der Interaktionsseiten“ (agent-driven-interactions/03 und 04,
 * sicherheit.md „Ressourcen vor Veröffentlichung in unveränderlichen Stand
 * kopieren“, architektur.md „unveränderliche, per Digest adressierte
 * Ressourcen“): Der Gast lädt nie aus dem Arbeitsordner, sondern aus einem
 * Stand je Frage und Fassung in den App-Daten. Den legt das erste Öffnen der
 * Fassung an; jedes weitere Öffnen, auch nach einem Neustart und in einem
 * anderen Fenster, zeigt denselben Inhalt. Eine Antwort gilt so dem Inhalt, den
 * der Nutzer sah, auch wenn sich das Paket im Arbeitsordner seither änderte.
 * Umgesetzt in `adapters/node-files/interaction-packages.ts`.
 *
 * Gründe:
 * - `missing`: Arbeitsordner oder Paket fehlen.
 * - `outside`: Das Paket liegt (über einen Verweis) nicht im Arbeitsordner.
 * - `too-large`: mehr Dateien oder Bytes als erlaubt.
 * - `failed`: sonst; die Ursache steht nicht im Ergebnis.
 */
import type { EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'

export type PackageReason = 'missing' | 'outside' | 'too-large' | 'failed'

/** Der unveränderliche Stand: sein Ordner (kanonisch) und der SHA-256 über Pfade und Inhalte. */
export interface PackageSnapshot {
  root: string
  digest: string
}

export interface InteractionPackages {
  /**
   * Der Stand des Pakets `packagePath` (relativ, mit `/`) unter `workdir` für
   * diese Frage und Fassung: der vorhandene oder ein neu kopierter. Kopiert
   * werden nur normale Dateien mit einem Namen, den das Schema ausliefert;
   * Verweise und Dateien mit mehreren harten Links bleiben draußen. Ist der
   * Einstieg `entry` nicht darunter (das Paket entsteht noch, eine Datei ist
   * gesperrt), entsteht kein Stand: `missing`, und das nächste Öffnen versucht es neu.
   */
  snapshot(request: {
    interactionId: string
    version: number
    workdir: string
    packagePath: string
    entry: EntryPath
  }): Promise<PackageSnapshot | Refused<PackageReason>>
  /**
   * Die Bytes der Datei `entry` unter dem Stand `root`, höchstens `limit`.
   * Nur eine normale Datei ohne Verweis auf dem Weg und mit genau einem
   * harten Link; geöffnet wird genau die geprüfte Datei.
   */
  read(root: string, entry: EntryPath, limit: number): Promise<Uint8Array | Refused<'missing' | 'too-large'>>
}
