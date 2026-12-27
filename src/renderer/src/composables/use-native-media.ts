import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { api } from '../app/api'
import { loadReason, type MediaReason } from '../sessions/native-media-view'

type MediaStill =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'ready'; url: string; blob: Blob }
  | { phase: 'failed'; reason: MediaReason }

/**
 * Das Bild eines Medienblocks, erst auf Wunsch und nur über den geprüften Lesepfad der Umgebung
 * (`preview.documentImage`: Endung, Inhalt, Größe, Ort). Die Blob-Adresse gehört der Ansicht.
 */
export function useNativeMedia(path: () => string | undefined) {
  const still = shallowRef<MediaStill>({ phase: 'idle' })
  let attempt = 0

  function reset() {
    attempt++
    if (still.value.phase === 'ready') URL.revokeObjectURL(still.value.url)
    still.value = { phase: 'idle' }
  }

  async function load() {
    const target = path()
    if (!target || still.value.phase === 'loading' || still.value.phase === 'ready') return
    const current = ++attempt
    still.value = { phase: 'loading' }
    const reply = await api.preview.documentImage(target).catch(() => ({ reason: 'failed' }) as const)
    if (current !== attempt) return
    if ('reason' in reply) {
      still.value = { phase: 'failed', reason: loadReason(reply) }
      return
    }
    const blob = new Blob([Uint8Array.from(reply.data)], { type: reply.mimeType })
    still.value = { phase: 'ready', url: URL.createObjectURL(blob), blob }
  }

  // Ein anderer Pfad (neue Fassung des Blocks) braucht einen neuen Wunsch.
  watch(path, reset)
  onBeforeUnmount(reset)
  return { still, load }
}
