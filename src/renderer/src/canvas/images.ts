/**
 * Blob-Adressen für Bilder; sie ändern sich mit den Daten und werden freigegeben, sobald sie nicht mehr gelten.
 * `create` und `revoke` sind `URL.createObjectURL` und `URL.revokeObjectURL`, für Tests ersetzbar.
 */
import type { CanvasFilePreview } from '../../../shared/contract/canvas'

export interface ImageUrls {
  /** Gleicht mit den aktuellen Vorschauen ab; `undefined`, wenn sich keine Adresse geändert hat, sonst alle (Pfad zu Adresse). */
  sync(files: Record<string, CanvasFilePreview>): Record<string, string> | undefined
  /** Gibt alle Adressen frei. */
  clear(): void
}

export function createImageUrls(create: (blob: Blob) => string, revoke: (url: string) => void): ImageUrls {
  const sources = new Map<string, { data: Uint8Array; url: string }>()
  return {
    sync(files) {
      let changed = false
      for (const [path, entry] of sources) {
        const now = files[path]?.preview
        if (now?.kind === 'image' && now.data === entry.data) continue
        revoke(entry.url)
        sources.delete(path)
        changed = true
      }
      for (const [path, { preview }] of Object.entries(files)) {
        if (preview.kind !== 'image' || sources.has(path)) continue
        const blob = new Blob([preview.data as Uint8Array<ArrayBuffer>], { type: preview.mimeType })
        sources.set(path, { data: preview.data, url: create(blob) })
        changed = true
      }
      return changed ? Object.fromEntries([...sources].map(([path, entry]) => [path, entry.url])) : undefined
    },
    clear() {
      for (const { url } of sources.values()) revoke(url)
      sources.clear()
    }
  }
}
