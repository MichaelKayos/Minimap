import { shallowRef, watch } from 'vue'
import { targets } from '../../../shared/provider-settings'
import { api } from '../app/api'

/** Eine veraltete Antwort darf die Auswahl nach einem Anbieterwechsel nicht ersetzen. */
export function useGeminiModels(enabled: () => boolean) {
  const models = shallowRef<string[]>([])
  watch(
    enabled,
    async (active, _, cleanup) => {
      models.value = []
      if (!active) return
      let current = true
      cleanup(() => {
        current = false
      })
      const reply = await api.providers.offer({ ...targets.gemini }).catch(() => undefined)
      if (current && reply && 'value' in reply) models.value = reply.value.options.models.map((item) => item.id)
    },
    { immediate: true }
  )
  return models
}
