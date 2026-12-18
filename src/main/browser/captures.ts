/**
 * Aufnahmen eines Bereichs (design-studio/14): der Host nimmt das Bild, hier
 * gelten die Grenzen (2 MiB je Aufnahme, 100 MiB je Umgebung), dann geht es in
 * die lokale Ablage. Je Umgebung nacheinander, damit zwei Aufnahmen die Grenze
 * nicht gemeinsam überschreiten. Ältere Aufnahmen werden nie still gelöscht;
 * eine Aufnahme geht mit ihrem verworfenen Entwurf oder ihrer gelöschten Rückmeldung.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { DocumentRef } from '../../shared/browser'
import { captureRefusal, type CaptureInfo, type CaptureResult } from '../../shared/browser-capture'
import type { PageRect } from '../../shared/browser-marking'
import { STUDIO_ID_RANDOM_BYTES, studioId } from '../../shared/studio/ids'
import type { BrowserHost } from '../ports/browser-host'
import type { CaptureStore } from '../ports/capture-store'

interface CaptureDependencies {
  host: Pick<BrowserHost, 'capture'>
  store: CaptureStore
  /** Uhr und Zufall der Kennung; nur Tests geben andere. */
  now?: () => number
  random?: () => Uint8Array
}

export function createCaptures({
  host,
  store,
  now = Date.now,
  random = () => crypto.getRandomValues(new Uint8Array(STUDIO_ID_RANDOM_BYTES))
}: CaptureDependencies) {
  const queues = new Map<AbsolutePath, Promise<unknown>>()

  async function take(root: AbsolutePath, document: DocumentRef, rect: PageRect): Promise<CaptureResult> {
    const shot = await host.capture(document, rect)
    if ('reason' in shot) return shot
    const used = await store.usage(root)
    if (typeof used !== 'number') return used
    const refusal = captureRefusal(shot.png.byteLength, used)
    if (refusal) return { reason: refusal }
    const info: CaptureInfo = {
      captureId: studioId('cp', now(), random()),
      documentEpoch: document.documentEpoch,
      viewport: shot.viewport,
      rect,
      size: shot.size,
      scale: shot.scale,
      bytes: shot.png.byteLength
    }
    const saved = await store.save(root, info, shot.png)
    return 'reason' in saved ? saved : info
  }

  return {
    /** Eine Aufnahme ohne Rückmeldung (Kommentar abgebrochen) wieder löschen (design-studio/15). */
    discard: (root: AbsolutePath, captureId: string) => store.remove(root, captureId),
    /** Die Aufnahme gehört zur gespeicherten Rückmeldung; die Zuordnung bleibt lokal (S7). */
    link: (root: AbsolutePath, captureId: string, noteId: string) => store.link(root, captureId, noteId),
    /** Die Rückmeldung ist gelöscht: ihre Aufnahmen auch. */
    removeLinked: (root: AbsolutePath, noteId: string) => store.removeLinked(root, noteId),
    capture(root: AbsolutePath, document: DocumentRef, rect: PageRect): Promise<CaptureResult> {
      const next = (queues.get(root) ?? Promise.resolve()).then(() => take(root, document, rect))
      const settled = next.catch(() => undefined)
      queues.set(root, settled)
      void settled.then(() => {
        if (queues.get(root) === settled) queues.delete(root)
      })
      return next
    }
  }
}
