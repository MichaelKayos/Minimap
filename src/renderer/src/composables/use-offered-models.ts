import { shallowRef, watch } from 'vue'
import type { ProfileProvider } from '../../../shared/agent-profiles/model'
import { targets } from '../../../shared/provider-settings'
import { api } from '../app/api'

/** Die Anbieter, deren Modelle die CLI selbst nennt; die von Claude Code stehen fest. */
const sources = { codex: targets.chat, gemini: targets.gemini }

/** Eine veraltete Antwort darf die Auswahl nach einem Anbieterwechsel nicht ersetzen. */
export function useOfferedModels(provider: () => ProfileProvider | undefined) {
  const models = shallowRef<string[]>([])
  watch(
    provider,
    async (id, _, cleanup) => {
      models.value = []
      if (id !== 'codex' && id !== 'gemini') return
      let current = true
      cleanup(() => {
        current = false
      })
      const reply = await api.providers.offer({ ...sources[id] }).catch(() => undefined)
      if (current && reply && 'value' in reply) models.value = reply.value.options.models.map((item) => item.id)
    },
    { immediate: true }
  )
  return models
}
