/**
 * Die Statuswörter der Nutzer-Erweiterungen im Fenster (erweiterungen/28, Entscheidungen 6 und 7): je Erweiterung
 * das zuletzt gesetzte Wort, vom Renderer-Teil dieses Fensters (`status.set` im Bündel) oder vom Haupt-Teil ihrer
 * Instanz (`user-extensions.status`, beim Öffnen aus `user-extensions.list`). Vor dem ersten Gebrauch steht keins; kein
 * Wort lädt ein Bündel. Was nicht mehr läuft oder neu lädt, verliert sein Wort (`retain`, `set(id, null)`).
 * Die Statusleiste liest nur hier (`useUserExtensionsStore().statusWords`).
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

export const useUserExtensionStatusStore = defineStore('user-extension-status', () => {
  /** `id` der Erweiterung → Schlüssel ihres Katalogs. */
  const words = shallowRef<ReadonlyMap<string, string>>(new Map())

  /** Setzt das Wort von `id`; `null` nimmt es weg. */
  function set(id: string, word: string | null): void {
    if ((words.value.get(id) ?? null) === word) return
    const next = new Map(words.value)
    if (word === null) next.delete(id)
    else next.set(id, word)
    words.value = next
  }

  /** Behält nur die Wörter der Erweiterungen in `ids` (die laufen). */
  function retain(ids: ReadonlySet<string>): void {
    if ([...words.value.keys()].every((id) => ids.has(id))) return
    words.value = new Map([...words.value].filter(([id]) => ids.has(id)))
  }

  return { words, set, retain }
})
