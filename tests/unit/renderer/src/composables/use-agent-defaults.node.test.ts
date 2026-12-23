/**
 * Rollenwahl ohne Inbox (erweiterungen/26, Kriterium 3): Ohne Anbieter von `agent-directory` die Vorgaben des Kerns
 * (Chief of Staff, Orchestrator) und keine Agenten der Workflows; mit Anbieter seine.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useAgentDefaults, useAgentProfiles } from '@src/renderer/src/composables/use-agent-defaults'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { providePluginSlots } from '@src/renderer/src/plugins'
import { useCapabilitiesStore } from '@src/renderer/src/stores/capabilities'
import { fakeApi } from '../../../api-module'

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
})

describe('useAgentDefaults (erweiterungen/26)', () => {
  it('ohne Anbieter die Vorgaben des Kerns, ohne Wahl keine, Agenten der Workflows leer', async () => {
    providePluginSlots()
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    const { defaults, find } = useAgentDefaults()
    expect(defaults.value.map(({ id }) => id)).toEqual(['chiefOfStaff', 'orchestrator'])
    expect(defaults.value.every(({ title, instructions }) => title && instructions)).toBe(true)
    expect(find('')).toBeUndefined()
    expect(find('orchestrator')?.id).toBe('orchestrator')
    expect(useAgentProfiles().value).toEqual([])
  })

  it('mit der Inbox gilt sie als Anbieter; geht sie aus, ohne Neustart der Rückfall des Kerns', async () => {
    providePluginSlots()
    const capabilities = useCapabilitiesStore()
    const { defaults } = useAgentDefaults()
    expect(capabilities.get('agent-directory')?.profiles()).toEqual({ value: [] })
    expect(defaults.value.map(({ id }) => id)).toEqual(['chiefOfStaff', 'orchestrator'])
    usePluginStates().setEnabled('inbox', false)
    await nextTick()
    expect(capabilities.get('agent-directory')).toBeUndefined()
    expect(defaults.value.map(({ id }) => id)).toEqual(['chiefOfStaff', 'orchestrator'])
  })
})
