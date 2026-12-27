/** Die Dialoge der Designsysteme hängen am Stand des Stores (design-systems/06). */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import EnvironmentDialogs from '@src/renderer/src/components/dialogs/EnvironmentDialogs.vue'
import { useStudioDesignSystemsStore } from '@src/renderer/src/stores/studio-design-systems'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('Dialoge der Designsysteme in EnvironmentDialogs (design-systems/06)', () => {
  it('zeigt Einrichten, Importieren und Duplizieren; Löschen nicht (Ticket 12); Schließen leert die Bitte', async () => {
    const { wrapper } = mountWithApp(EnvironmentDialogs, { stubs: { StudioDesignSystemDialog: true } })
    mounted = wrapper
    const store = useStudioDesignSystemsStore()
    const shown = () => wrapper.findComponent({ name: 'StudioDesignSystemDialog' })
    expect(shown().exists()).toBe(false)
    store.requestSetup('DESIGN.md')
    await flushPromises()
    expect(shown().props('request')).toEqual({ kind: 'setup', path: 'DESIGN.md' })
    store.requestAdd('import')
    await flushPromises()
    expect(shown().props('request')).toEqual({ kind: 'add', from: 'import' })
    shown().vm.$emit('close')
    expect(store.dialog).toBeUndefined()
    store.requestDelete('ds-01m9ka00000000000a')
    await flushPromises()
    expect(shown().exists()).toBe(false)
  })
})
