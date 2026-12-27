/**
 * Die Ordner im Sandbox-Ordner (ADR 0048). Er gehört zu keiner Umgebung, darum nicht der Port `EnvironmentFiles`.
 * Gründe statt Ausnahmen; nichts überschreibt etwas Vorhandenes.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'

type FolderRefusal = Refused<'exists' | 'denied' | 'locked' | 'no-space' | 'failed'>

export interface SandboxFolders {
  /** Der Ordner ohne Verweise im Pfad; `undefined`, wenn es ihn nicht gibt. */
  resolve(folder: AbsolutePath): Promise<AbsolutePath | undefined>
  /** Legt den Ordner samt Eltern an, wenn er fehlt; der Pfad wie bei `resolve`. */
  ensure(folder: AbsolutePath): Promise<{ path: AbsolutePath } | FolderRefusal>
  /** Legt einen neuen Unterordner an; gibt es den Namen schon, `exists`. */
  create(parent: AbsolutePath, name: string): Promise<{ path: AbsolutePath } | FolderRefusal>
  /** Ob unter dem Pfad etwas liegt. */
  has(path: AbsolutePath): Promise<boolean>
  /** Was unter dem Pfad liegt, ohne einem Verweis zu folgen; auch eine Junction ist ein `link`. */
  kind(path: AbsolutePath): Promise<'folder' | 'link' | 'other' | 'missing' | FolderRefusal>
  /** Die Namen im Ordner; ein fehlender hat keine. */
  names(folder: AbsolutePath): Promise<readonly string[] | FolderRefusal>
  /**
   * Benennt einen Ordner um; wiederholt kurz, solange ein anderes Programm ihn hält (Windows, dann `locked` oder
   * `denied`). Nach `signal` kein weiterer Versuch. `other-drive`: Das Ziel liegt auf einem anderen Laufwerk; dorthin
   * geht nur `copy`.
   */
  move(
    folder: AbsolutePath,
    parent: AbsolutePath,
    name: string,
    signal?: AbortSignal
  ): Promise<{ path: AbsolutePath } | FolderRefusal | Refused<'other-drive'>>
  /**
   * Kopiert einen Ordner unter einen freien Namen, auch auf ein anderes Laufwerk, und prüft die Kopie Byte für Byte.
   * Verweise und Junctions werden wieder Verweise, gefolgt wird keinem. `stamp`: der kopierte Stand der Quelle, siehe
   * dort; änderte sie sich beim Kopieren, `failed`. Bei jedem Grund liegt noch da, was schon kopiert ist.
   */
  copy(
    folder: AbsolutePath,
    parent: AbsolutePath,
    name: string,
    signal: AbortSignal
  ): Promise<{ path: AbsolutePath; stamp: string } | FolderRefusal | Refused<'stopped'>>
  /**
   * Ein Kennzeichen für alles im Ordner: Namen, Größen, Änderungszeiten, Ziele der Verweise. Derselbe Wert heißt, dass
   * sich nichts geändert hat, auch nach dem Umbenennen des Ordners. `undefined`: nicht lesbar.
   */
  stamp(folder: AbsolutePath): Promise<string | undefined>
  /** Entfernt den Ordner samt Inhalt, ohne Verweisen zu folgen. */
  remove(folder: AbsolutePath): Promise<'removed' | FolderRefusal>
  /**
   * Löscht den Ordner samt Inhalt, Eintrag für Eintrag. Verweise und Junctions verschwinden selbst, auch wenn `folder`
   * einer ist; in ihr Ziel und in eingehängte Laufwerke geht es nie. Nach `signal` hört es auf (`stopped`). Lässt sich
   * ein Eintrag nicht löschen, geht der Rest trotzdem. `keepLast` (relativ, mit `/`) geht erst, wenn alles andere weg
   * ist: Bleibt etwas liegen, liegt auch er noch da. Ein fehlender Ordner gilt als gelöscht.
   */
  discard(
    folder: AbsolutePath,
    options: { signal: AbortSignal; keepLast?: string }
  ): Promise<'removed' | 'stopped' | FolderRefusal>
}
