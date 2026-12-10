import { computed, ref } from 'vue'
import { api } from '../app/api'
import { readableError } from '../errors/readable-error'
import { useMessages } from './use-i18n'

/**
 * Öffnet Dateien im Standardprogramm. Das Programm zu starten dauert; solange eine Anfrage läuft,
 * gilt ein weiterer Klick nicht. `failure` ist der Grund, falls es nicht ging, sonst leer.
 */
export function useExternalOpen() {
  const opening = ref(false)
  const failure = ref('')
  const t = useMessages()
  /** Die Aufschrift des Knopfs: „Wird geöffnet …“, solange es läuft. */
  const label = computed(() => (opening.value ? t.value.files.preview.opening : t.value.files.preview.openExternally))

  async function open(path: string): Promise<void> {
    if (opening.value) return
    opening.value = true
    failure.value = ''
    try {
      const reason = await api.preview.openFile(path).catch((error: unknown) => readableError(error).text)
      if (reason) failure.value = reason
    } finally {
      opening.value = false
    }
  }

  return { opening, failure, label, open }
}
