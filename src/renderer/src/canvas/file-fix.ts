/**
 * Pfade neuer Dateiknoten gelten ab dem Vault. Kennt die Ansicht ihn noch nicht, steht der Pfad zunächst ab der
 * Umgebung; sobald der Hauptprozess das Ziel meldet, wird er berichtigt. Hier die Knoten, die noch warten.
 */
import type { CanvasDoc } from '../../../shared/canvas/model'
import { fileValueFor, vaultFrom } from './interaction'

export interface FileFix {
  id: string
  /** Der berichtigte Wert für das Feld `file`. */
  file: string
  undoGroup: string
}

export interface PendingFileFixes {
  add(id: string, picked: string, undoGroup: string): void
  /**
   * Geht die Wartenden durch. Wer aus dem Dokument verschwunden ist, wird vergessen; wer ein Ziel hat, verlässt
   * die Liste und kommt nur dann zurück, wenn sich der Pfad ändert.
   */
  settle(doc: CanvasDoc | undefined, resolved: (path: string) => string | undefined): FileFix[]
}

export function createPendingFileFixes(): PendingFileFixes {
  const pending = new Map<string, { picked: string; undoGroup: string }>()
  return {
    add: (id, picked, undoGroup) => void pending.set(id, { picked, undoGroup }),
    settle(doc, resolved) {
      const fixes: FileFix[] = []
      for (const [id, { picked, undoGroup }] of pending) {
        const found = doc?.nodes.find((n) => n.id === id)
        if (!found || found.type !== 'file' || found.file === undefined) {
          pending.delete(id)
          continue
        }
        const target = resolved(found.file)
        if (target === undefined) continue
        pending.delete(id)
        const corrected = fileValueFor(picked, vaultFrom(found.file, target))
        if (corrected !== found.file) fixes.push({ id, file: corrected, undoGroup })
      }
      return fixes
    }
  }
}
