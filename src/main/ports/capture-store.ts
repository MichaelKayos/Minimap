import type { AbsolutePath } from '../../shared/brands'
import type { CaptureInfo } from '../../shared/browser-capture'

/** Die Ablage geht nicht: Ordner oder Datei in den App-Daten nicht schreibbar. */
export type CaptureStoreRefusal = { reason: 'unavailable' }

/**
 * Die Aufnahmen des Studios in den lokalen App-Daten (design-studio/14), je
 * Umgebung getrennt. Nie unter `.minimap/` und nie in einer eingecheckten Datei.
 */
export interface CaptureStore {
  /** Was die Aufnahmen der Umgebung `root` belegen, in Bytes. */
  usage(root: AbsolutePath): Promise<number | CaptureStoreRefusal>
  /** Legt das PNG und seine Angaben unter `info.captureId` ab. */
  save(root: AbsolutePath, info: CaptureInfo, png: Uint8Array): Promise<{ ok: true } | CaptureStoreRefusal>
  /** Löscht eine Aufnahme, die keine Rückmeldung bekam (design-studio/15); eine fehlende ist schon weg. */
  remove(root: AbsolutePath, captureId: string): Promise<{ ok: true } | CaptureStoreRefusal>
  /**
   * Die Aufnahme gehört jetzt zur gespeicherten Rückmeldung `noteId`. Die
   * Zuordnung steht nur hier, nie in der Datei der Rückmeldung (S7); eine
   * fehlende Aufnahme ist nichts.
   */
  link(root: AbsolutePath, captureId: string, noteId: string): Promise<{ ok: true } | CaptureStoreRefusal>
  /** Löscht die Aufnahmen der gelöschten Rückmeldung `noteId`. */
  removeLinked(root: AbsolutePath, noteId: string): Promise<{ ok: true } | CaptureStoreRefusal>
}
