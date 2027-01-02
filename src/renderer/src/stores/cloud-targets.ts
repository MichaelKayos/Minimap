import { defineStore } from 'pinia'
import { computed, shallowReactive } from 'vue'
import type { CloudAction } from '../../../shared/sessions/cloud'
import { useEnvironmentStore } from './environment'

type Provider = 'claude' | 'codex'
type Targets = Record<Provider, readonly string[]>
const limit = 5

/** Eine Claude-Adresse und ihre Sitzungskennung bezeichnen dasselbe Ziel. */
export function cloudIdentifier(provider: Provider, text: string) {
  return provider === 'claude' ? text.trim().replace(/^https:\/\/claude\.ai\/code\//, '') : text.trim()
}

/** Nur im aktuellen Fenster. Keine Prompts, Startparameter oder Ausgaben der CLI aufbewahren. */
export const useCloudTargetsStore = defineStore('cloud-targets', () => {
  const environment = useEnvironmentStore()
  const path = computed(() => environment.environment?.path)
  const projects = shallowReactive(new Map<string, Targets>())
  const recent = computed<Targets>(() => (path.value && projects.get(path.value)) || { codex: [], claude: [] })

  function update(provider: Provider, id: string, add: boolean) {
    if (!path.value) return
    const others = recent.value[provider].filter((entry) => entry !== id)
    const next = { ...recent.value, [provider]: add ? [id, ...others].slice(0, limit) : others }
    if (!next.codex.length && !next.claude.length) projects.delete(path.value)
    else projects.set(path.value, next)
  }

  function remember(action: CloudAction) {
    if (action.kind === 'claude-attach') update('claude', cloudIdentifier('claude', action.url), true)
    else if ('task' in action) update('codex', action.task, true)
  }

  function forget(provider: Provider, id: string) {
    update(provider, id, false)
  }

  return { recent, remember, forget }
})
