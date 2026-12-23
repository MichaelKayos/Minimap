/**
 * Die Vorgaben der Rollenwahl in „Neue Session“ und im nativen Team (erweiterungen/26): Bietet eine Erweiterung
 * `agent-directory` an, ihre `defaults()`; ohne Anbieter, oder wenn er `unavailable` antwortet, die Rückfall-Vorgaben
 * des Kerns (`CORE_DEFAULT_AGENTS`, Texte aus dem Katalog `agentDefaults`). Fällt der Anbieter weg, gilt ohne
 * Neustart der Rückfall (Q11). Dazu die Agenten der Workflows aus derselben Fähigkeit (`useAgentProfiles`). Reaktiv:
 * liest Stores und die Sprache.
 */
import { computed, type ComputedRef } from 'vue'
import { CORE_DEFAULT_AGENTS } from '../../../shared/agent-profiles/default-agents'
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import type { AgentDefault } from '../../../shared/capabilities/agent-directory'
import { useCapabilitiesStore } from '../stores/capabilities'
import { currentLanguage, m } from './use-i18n'

/** Die Vorgaben des Kerns in der Sprache des Fensters; auch die Inbox bietet sie an. */
export function coreAgentDefaults(): readonly AgentDefault[] {
  const texts = m().agentDefaults
  const lang = currentLanguage()
  return CORE_DEFAULT_AGENTS.map((id) => ({ id, ...texts[id], lang }))
}

interface AgentDefaults {
  readonly defaults: ComputedRef<readonly AgentDefault[]>
  /** Die Vorgabe mit dieser `id`; ohne Wahl (`''`) oder unbekannt keine. */
  find(id: string): AgentDefault | undefined
}

export function useAgentDefaults(): AgentDefaults {
  const capabilities = useCapabilitiesStore()
  const defaults = computed(() => {
    const offered = capabilities.get('agent-directory')?.defaults()
    return offered && 'value' in offered ? offered.value : coreAgentDefaults()
  })
  return { defaults, find: (id) => (id ? defaults.value.find((one) => one.id === id) : undefined) }
}

/** Die Agenten, die ein Workflow als Schritt wählt: die des Anbieters von `agent-directory`, ohne ihn keine. */
export function useAgentProfiles(): ComputedRef<readonly AgentProfile[]> {
  const capabilities = useCapabilitiesStore()
  return computed(() => {
    const offered = capabilities.get('agent-directory')?.profiles()
    return offered && 'value' in offered ? offered.value : []
  })
}
