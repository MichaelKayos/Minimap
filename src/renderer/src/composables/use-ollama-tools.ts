/**
 * Ob ein Modell von Ollama Werkzeuge kann (G6), für „Nur Chat“ unter dem Eingabefeld. Einmal gelernt, gilt die Antwort
 * für das ganze Fenster: Jedes Eingabefeld fragt nur ein noch unbekanntes Modell, und das Wort bleibt, wenn Ollama
 * danach nicht mehr läuft. Gelernt wird aus `api.ollama.status()`, auch aus dem Dialog „Neue Session“.
 */
import { computed, reactive, watch, type Ref } from 'vue'
import type { OllamaModel } from '../../../shared/sessions/ollama'
import { api } from '../app/api'
import { learnCloudModels } from '../sessions/ollama-cloud'

const known = reactive(new Map<string, boolean>())

/** Merkt sich, welche Modelle Werkzeuge können und welche in der Cloud laufen. */
export function learnOllamaModels(models: readonly Pick<OllamaModel, 'name' | 'tools' | 'cloud'>[]): void {
  // Zuerst die Cloud: Wer `known` liest, rechnet danach neu und findet beides vor.
  learnCloudModels(models)
  for (const item of models) known.set(item.name, item.tools)
}

/** `false` für ein Modell ohne Werkzeuge; `undefined`, solange es unbekannt ist oder kein Ollama gefragt ist. */
export function useOllamaTools(on: Ref<boolean>, model: Ref<string | undefined>) {
  watch(
    [on, model],
    async ([active, name]) => {
      if (!active || !name || known.has(name)) return
      try {
        learnOllamaModels((await api.ollama.status()).models)
      } catch {
        // Ohne Antwort bleibt das Modell unbekannt; das Wort fehlt dann.
      }
    },
    { immediate: true }
  )
  return computed(() => (on.value && model.value !== undefined ? known.get(model.value) : undefined))
}
