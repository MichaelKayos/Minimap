import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { FileCursor } from '../preview/file-cursor'

/**
 * Zeile und Auswahl der Datei, in der der Nutzer zuletzt gelesen oder geschrieben hat
 * (agenten-zugriff/05). Die Vorschau meldet sie, die Ansicht des Fensters (`page-context`) nennt sie
 * nur, solange dieselbe Datei offen ist. Nur Zeilennummern, nie Text.
 */
export const useFileCursorStore = defineStore('fileCursor', () => {
  const last = shallowRef<{ path: string; cursor: FileCursor }>()

  /** Zeile und Auswahl in der Datei unter `path`, falls die Vorschau sie gemeldet hat. */
  function of(path: string): FileCursor | undefined {
    return last.value?.path === path ? last.value.cursor : undefined
  }

  /** Gleiche Meldungen gehen nicht zweimal hinaus: Das Senden vergleicht den Stand (`throttledSender`). */
  function report(path: string, cursor: FileCursor): void {
    last.value = { path, cursor }
  }

  /** Die Datei ist zu oder ihre Auswahl aufgehoben: nichts mehr nennen. */
  function forget(path: string): void {
    if (last.value?.path === path) last.value = undefined
  }

  return { of, report, forget }
})
