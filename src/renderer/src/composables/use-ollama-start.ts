/**
 * Ollama im Dialog „Neue Session“ (ollama-integration/08): fragt Zustand und Modelle (`api.ollama.status()`), wählt
 * das Standardmodell des Ordners vor (G23) und bildet „Denken“ auf den Aufwand `high` ab (G20). Verbindung, Ordner
 * und Start bleiben beim gemeinsamen `useNativeStart`.
 */
import { computed, onActivated, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import { ollamaModelOf, type OllamaStatus } from '../../../shared/sessions/ollama'
import { api } from '../app/api'
import { learnOllamaModels } from './use-ollama-tools'
import { useEnvironmentStore } from '../stores/environment'
import { useSettingsStore } from '../stores/settings'

interface Start {
  model: Ref<string>
  effort: Ref<string | null>
  check: () => Promise<void>
}

export function useOllamaStart(enabled: boolean, start: Start) {
  const settings = useSettingsStore()
  const environment = useEnvironmentStore()
  const preferred = computed(() => ollamaModelOf(settings.values, environment.environment?.path))
  /** Fehlt, solange die Prüfung läuft oder wenn sie scheiterte; dann zeigt der Dialog das allgemeine Wort. */
  const status = shallowRef<OllamaStatus>()
  const think = ref(false)
  let asked = 0
  watch(think, (on) => (start.effort.value = on ? 'high' : null))

  async function load(): Promise<void> {
    const mine = ++asked
    status.value = undefined
    try {
      const reply = await api.ollama.status()
      learnOllamaModels(reply.models)
      if (mine === asked) status.value = reply
    } catch {
      if (mine === asked) status.value = undefined
    }
  }
  async function recheck(): Promise<void> {
    await Promise.all([load(), start.check()])
  }
  function prefer(): void {
    if (!start.model.value) start.model.value = preferred.value ?? ''
  }
  if (enabled) {
    prefer()
    onMounted(load)
    onActivated(prefer)
  }
  return { status, think, preferred, recheck }
}
