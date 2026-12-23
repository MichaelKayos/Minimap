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
import type { SharedCopy } from '../../shared/interactions/project-content'

export type PackageReason = 'missing' | 'outside' | 'too-large' | 'failed'

/**
 * Woher ein Stand kommt (Ticket 12, vertrag.md „Custom liefert inline HTML oder ein … Manifest“): ein
 * Paketordner `packagePath` (relativ, mit `/`) unter dem Arbeitsordner oder Inline-HTML, das als
 * einzige Datei `entry` in den Stand kommt. Beide gehen denselben Weg: gleicher Stand, gleiche Darstellung.
 */
export type PackageSource = { packagePath: string } | { inline: string }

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
   * Seit Ticket 12 liegt der Stand meist schon gebunden vor: Die Veröffentlichungsprüfung weist ein
   * noch fehlendes Paket bei der Anlage ab (`missing_package`); dieser Weg bleibt für ein misslungenes Binden.
   */
  snapshot(
    request: { interactionId: string; version: number; workdir: string; entry: EntryPath } & PackageSource
  ): Promise<PackageSnapshot | Refused<PackageReason>>
  /**
   * Die Bytes der Datei `entry` unter dem Stand `root`, höchstens `limit`.
   * Nur eine normale Datei ohne Verweis auf dem Weg und mit genau einem
   * harten Link; geöffnet wird genau die geprüfte Datei.
   */
  read(root: string, entry: EntryPath, limit: number): Promise<Uint8Array | Refused<'missing' | 'too-large'>>
}

/** Warum eine Datei des Pakets nicht in den Stand kam: Verweis oder harter Link, ein Name, den das Schema nicht ausliefert, oder zu groß. */
export type SkipCause = 'link' | 'name' | 'too-large'

/** Ein geprüfter Entwurf eines Stands (Ticket 12): noch keiner Fassung zugeordnet. */
export interface PackageDraft {
  id: string
  /** Der Ordner der Dateien des Entwurfs (kanonisch), für den Prüflauf. */
  root: string
  digest: string
  /** Die Dateien des Stands (Pfad mit `/` → Bytes), genau die, die gebunden werden. */
  files: ReadonlyMap<string, Uint8Array>
  /** Dateien des Pakets, die nicht in den Stand kamen; höchstens `MAX_SKIPPED`. */
  skipped: readonly { path: string; cause: SkipCause }[]
}

/**
 * Port „Entwürfe der Pakete“ (Ticket 12, Q62, Q63): Die Veröffentlichung friert das Paket in einen
 * Entwurf in den App-Daten ein, prüft genau diese Bytes und bindet den Entwurf erst nach dem Wechsel
 * der Fassung an `<Frage>/v<Fassung>`. Ein `snapshot` derselben Fassung wartet auf ein laufendes Binden.
 */
export interface PackageDrafts {
  stage(request: { workdir: string; entry: EntryPath } & PackageSource): Promise<PackageDraft | Refused<PackageReason>>
  /** Der Entwurf wird der Stand dieser Fassung; gibt es ihn schon, bleibt der vorhandene und der Entwurf geht. */
  bind(
    draftId: string,
    target: { interactionId: string; version: number }
  ): Promise<PackageSnapshot | Refused<'failed'>>
  /** Verwirft einen Entwurf; ein unbekannter ändert nichts. */
  discard(draftId: string): Promise<void>
  /** Räumt Reste eines früheren Laufs weg (Entwürfe, halbe Stände, Dateikopien), die vor `before` (ms) entstanden. */
  sweep(before: number): Promise<void>
}

/**
 * Port „Dateikopien der Interaktionsseiten“ (Ticket 10, Q17): eine freigegebene Datei der Umgebung als Kopie für
 * genau einen Gast, nie ein Pfad. Gründe: `outside` (Verweis auf dem Weg, mehrere harte Links, kein normaler
 * Ordner, oder die Datei ist nicht mehr dieselbe wie bei der Freigabe), `missing`, `too-large`, `failed`.
 */
type FileCopyReason = 'outside' | 'missing' | 'too-large' | 'failed'

export interface InteractionFileCopies {
  /**
   * Die Datei `path` (relativ, mit `/`) unter `workdir`, wenn sie kopierbar ist: ihr kanonischer Pfad mit ihrer
   * Identität (Gerät und Inode) und dem SHA-256 ihres Inhalts als ein Text. Ändert sich Ziel, Datei oder Inhalt,
   * ändert sich der Text.
   */
  locate(workdir: string, path: string): Promise<string | Refused<'outside' | 'missing' | 'too-large'>>
  /**
   * Kopiert die Datei für die Instanz, wenn sie noch `target` ist (`locate`), in deren Ordner der Kopien; gibt
   * diesen Ordner zurück. Gelesen wird genau die geprüfte Datei.
   */
  copy(request: {
    instance: string
    fileId: string
    workdir: string
    path: string
    target: string
  }): Promise<{ root: string } | Refused<FileCopyReason>>
  /** Die Bytes der Kopie `fileId` unter `root`, höchstens `limit`. */
  read(root: string, fileId: string, limit: number): Promise<Uint8Array | Refused<'missing' | 'too-large'>>
  /** Entfernt die Kopien einer Instanz; ohne Kopien nichts. */
  drop(instance: string): Promise<void>
}

/** Die freigegebenen Kopien je Gast für das Schema der Gäste (Ticket 10): Ordner und je Datei-ID der Typ. */
export interface GuestCopies {
  of(instance: string): { root: string; types: ReadonlyMap<string, string> } | undefined
  /** Die Projektinhalte mit Art (Ticket 19), die die Seite über `minimap.file(id)` bekommt; ohne keine. */
  shared(instance: string): Readonly<Record<string, SharedCopy>> | undefined
  read: InteractionFileCopies['read']
  /** Der Gast der Instanz ist weg: Seine Kopien enden. */
  released(instance: string): void
}

/**
 * Die Dateien eines schon eingefrorenen Stands (agent-driven-interactions/20): für die Kopie einer Fassung ins
 * Studio. Liest nur, was unter `<Frage>/v<Fassung>/` schon liegt, nie neu aus dem Arbeitsordner: Eine Fassung ohne
 * Stand ist `missing`, statt die heutigen Dateien als frühere Fassung auszugeben.
 */
export interface FrozenSnapshots {
  files(
    interactionId: string,
    version: number
  ): Promise<ReadonlyMap<EntryPath, Uint8Array> | Refused<'missing' | 'too-large' | 'failed'>>
}
