import type { AbsolutePath } from '../../src/shared/brands'
import type { CaptureInfo } from '../../src/shared/browser-capture'
import type { CaptureStore } from '../../src/main/ports/capture-store'

/** Die Aufnahmen im Speicher; `failing` lässt jede Ablage mit `unavailable` scheitern. */
export interface FakeCaptureStore extends CaptureStore {
  saved(root: AbsolutePath): readonly { info: CaptureInfo; png: Uint8Array; noteId?: string }[]
  failing: boolean
}

export function fakeCaptureStore(): FakeCaptureStore {
  const roots = new Map<AbsolutePath, { info: CaptureInfo; png: Uint8Array; noteId?: string }[]>()
  const store: FakeCaptureStore = {
    failing: false,
    saved: (root) => roots.get(root) ?? [],
    async usage(root) {
      if (store.failing) return { reason: 'unavailable' }
      // Wie die Ablage auf der Platte: Bild und Angaben zählen.
      return store
        .saved(root)
        .reduce((sum, { info, png, noteId }) => sum + png.byteLength + JSON.stringify({ ...info, noteId }).length, 0)
    },
    async save(root, info, png) {
      if (store.failing) return { reason: 'unavailable' }
      roots.set(root, [...store.saved(root), { info, png }])
      return { ok: true }
    },
    async remove(root, captureId) {
      if (store.failing) return { reason: 'unavailable' }
      roots.set(
        root,
        store.saved(root).filter(({ info }) => info.captureId !== captureId)
      )
      return { ok: true }
    },
    async link(root, captureId, noteId) {
      if (store.failing) return { reason: 'unavailable' }
      roots.set(
        root,
        store.saved(root).map((entry) => (entry.info.captureId === captureId ? { ...entry, noteId } : entry))
      )
      return { ok: true }
    },
    async removeLinked(root, noteId) {
      if (store.failing) return { reason: 'unavailable' }
      roots.set(
        root,
        store.saved(root).filter((entry) => entry.noteId !== noteId)
      )
      return { ok: true }
    }
  }
  return store
}
