import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import SettingsMcpServerGroup from '@src/renderer/src/components/settings/SettingsMcpServerGroup.vue'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { mergeSlots } from '@src/renderer/src/frame/plugin-slots'
import { usePluginSlotsStore } from '@src/renderer/src/stores/plugin-slots'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

const TOKEN = `mm_7Qf2${'z'.repeat(39)}`

async function group(host: 'linux' | 'win32' = 'linux') {
  const api = createFakeApi({ host: { id: host } })
  api.answer(contract.mcpEndpoint.token, () => ({ token: TOKEN }))
  api.answer(contract.mcpEndpoint.start, () => ({ state: 'running', port: 47615 }))
  api.answer(contract.mcpEndpoint.stop, () => ({ state: 'stopped' }))
  api.answer(contract.mcpEndpoint.renewToken, () => ({ ok: true }))
  api.answer(contract.mcpEndpoint.disconnect, () => ({ ok: true }))
  const mounted = mountWithApp(SettingsMcpServerGroup, { api, attach: true })
  useSettingsStore().follow()
  await flushPromises()
  return mounted
}

describe('Einstellungen › MCP-Server (mcp-server/07)', () => {
  it('liest Zustand, Überwachung und Token beim Erscheinen; Starten und Stoppen gehen an den Hauptprozess', async () => {
    const { wrapper, api } = await group()
    expect(wrapper.get('.state').text()).toBe('aus')
    expect(wrapper.get('.token-line').text()).toBe('export MINIMAP_MCP_TOKEN=mm_7Qf2••••••••••')
    await wrapper.get('.control-row button').trigger('click')
    await flushPromises()
    expect(api.mcpEndpoint.start).toHaveBeenCalledTimes(1)
    expect(wrapper.get('.state').text()).toBe('läuft auf Port 47615')
    await wrapper.get('.control-row button').trigger('click')
    await flushPromises()
    expect(api.mcpEndpoint.stop).toHaveBeenCalledTimes(1)
    expect(wrapper.get('.state').text()).toBe('gestoppt')
  })

  it('scheitert das Lesen des Tokens, stehen Zustand und Server trotzdem da; „Kopieren“ wartet', async () => {
    const api = createFakeApi({ host: { id: 'linux' } })
    api.answer(contract.mcpEndpoint.state, () => ({ state: 'running', port: 47615 }))
    api.answer(contract.mcpEndpoint.token, () => Promise.reject(new Error('kaputt')))
    const { wrapper } = mountWithApp(SettingsMcpServerGroup, { api })
    await flushPromises()
    expect(wrapper.get('.state').text()).toBe('läuft auf Port 47615')
    expect(wrapper.get<HTMLButtonElement>('.token button').element.disabled).toBe(true)
  })

  it('unter Windows die Zeile für PowerShell, nach dem System des Fensters', async () => {
    const { wrapper } = await group('win32')
    expect(wrapper.get('.token-line').text()).toBe('$env:MINIMAP_MCP_TOKEN = "mm_7Qf2••••••••••"')
  })

  it('folgt Wechseln des Zustands und der Überwachung aus dem Hauptprozess', async () => {
    const { wrapper, api } = await group()
    api.emit('mcpEndpoint.stateChanged', { state: 'port-in-use', port: 47615 })
    await flushPromises()
    expect(wrapper.get('.state').text()).toBe('Port belegt')
    api.emit('mcpEndpoint.stateChanged', { state: 'running', port: 47615 })
    api.emit('mcpEndpoint.monitorChanged', {
      clients: [{ id: 1, server: 'inbox', name: 'claude-code', version: null, since: 0, calls: 1 }],
      servers: {
        extensions: { mounted: true, tools: [], callCount: 0, calls: [] },
        inbox: { mounted: true, tools: [], callCount: 1, calls: [] },
        minimap: { mounted: true, tools: [], callCount: 0, calls: [] }
      }
    })
    await flushPromises()
    expect(wrapper.get('[data-server="inbox"] .state').text()).toBe('an · 1 Client · 1 Aufruf')
  })

  it('Port, „Mit der App starten“ und die Schalter der Server sind Einstellungen', async () => {
    const { wrapper, api } = await group()
    await wrapper.get('input[name="mcp-port"]').setValue('50000')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'mcpEndpointPort', value: 50000 })
    await wrapper.get('input[name="mcp-with-app"]').setValue(true)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'mcpEndpointAutoStart', value: true })
    await wrapper.get('input[name="mcp-server-extensions"]').setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'mcpServerExtensions', value: false })
    expect(wrapper.get('[data-server="extensions"] .state').text()).toBe('aus')
    await wrapper.get('input[name="mcp-server-inbox"]').setValue(false)
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'mcpServerInbox', value: false })
  })

  it('„Token erneuern“ nach der Rückfrage, dann der neue Token; ein Fehler beim Schreiben als ruhiger Hinweis', async () => {
    const { wrapper, api } = await group()
    const renewed = `mm_Neu1${'n'.repeat(39)}`
    api.answer(contract.mcpEndpoint.token, () => ({ token: renewed }))
    await wrapper.get('[aria-haspopup="dialog"]').trigger('click')
    await wrapper.get('.renew-dialog .button.danger').trigger('click')
    await flushPromises()
    expect(api.mcpEndpoint.renewToken).toHaveBeenCalledTimes(1)
    expect(wrapper.get('.token-line').text()).toBe('export MINIMAP_MCP_TOKEN=mm_Neu1••••••••••')

    api.answer(contract.mcpEndpoint.renewToken, () => ({ reason: 'write-failed' }))
    await wrapper.get('[aria-haspopup="dialog"]').trigger('click')
    await wrapper.get('.renew-dialog .button.danger').trigger('click')
    await flushPromises()
    expect(useNoticesStore().notice?.text).toBe('Token nicht erneuert: Die Datei ließ sich nicht schreiben.')
  })

  it('„Verbindungen trennen“ trennt nur den Server der Zeile', async () => {
    const { wrapper, api } = await group()
    api.emit('mcpEndpoint.monitorChanged', {
      clients: [{ id: 4, server: 'extensions', name: null, version: null, since: 0, calls: 0 }],
      servers: {
        extensions: { mounted: true, tools: [], callCount: 0, calls: [] },
        inbox: { mounted: true, tools: [], callCount: 0, calls: [] },
        minimap: { mounted: true, tools: [], callCount: 0, calls: [] }
      }
    })
    await flushPromises()
    await wrapper.get('[data-server="extensions"] .actions button').trigger('click')
    await wrapper.get('[data-server="extensions"] .details-head button').trigger('click')
    expect(api.mcpEndpoint.disconnect).toHaveBeenCalledWith({ server: 'extensions' })
  })

  it('folgt dem Endpunkt nur, solange die Gruppe zu sehen ist (Q20)', async () => {
    const { wrapper, api } = await group()
    expect(api.listeners('mcpEndpoint.stateChanged')).toBe(1)
    expect(api.listeners('mcpEndpoint.monitorChanged')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('mcpEndpoint.stateChanged')).toBe(0)
    expect(api.listeners('mcpEndpoint.monitorChanged')).toBe(0)
  })
})

describe('Einstellungen › MCP-Server: Ohne laufende App (stdio) (mcp-server/09)', () => {
  const Probe = defineComponent(() => () => h('p', { class: 'inbox-stdio' }, 'Konfiguration der Inbox'))

  it('zeigt die Beiträge der Erweiterungen zuletzt, zugeklappt; geht die Erweiterung aus, fehlt der Abschnitt', async () => {
    const { wrapper } = await group()
    usePluginSlotsStore().parts = [
      { id: 'inbox', slots: { ...mergeSlots([]), stdioSettings: [Probe] }, capabilities: {} }
    ]
    await flushPromises()
    const section = wrapper.get('[data-section="stdio"]')
    expect(wrapper.findAll('section').at(-1)?.attributes('data-section')).toBe('stdio')
    expect(section.find('.inbox-stdio').exists()).toBe(false)
    await section.get('button[aria-expanded]').trigger('click')
    expect(section.get('.inbox-stdio').text()).toBe('Konfiguration der Inbox')

    usePluginStates().setEnabled('inbox', false)
    await flushPromises()
    expect(wrapper.find('[data-section="stdio"]').exists()).toBe(false)
  })
})

describe('Einstellungen › MCP-Server: lokale Tür (agenten-zugriff/16)', () => {
  it('zeigt unter dem Endpunkt, dass die Tür zu ist, mit Grund, und folgt dem Wechsel', async () => {
    const api = createFakeApi({ host: { id: 'win32' } })
    api.answer(contract.mcpEndpoint.token, () => ({ token: TOKEN }))
    api.answer(contract.agentDoor.state, () => ({ state: 'closed', reason: 'access-list-failed' }))
    const { wrapper } = mountWithApp(SettingsMcpServerGroup, { api, attach: true })
    useSettingsStore().follow()
    await flushPromises()
    const door = () => wrapper.get('[data-section="endpoint"] [data-setting="agent-door"]')
    expect(door().text()).toBe('Lokale Türgeschlossen · Zugriffsliste')
    // Den einen Status des Abschnitts behält der Endpunkt (E2E sucht ihn per Rolle).
    expect(wrapper.findAll('[data-section="endpoint"] [role="status"]')).toHaveLength(1)
    api.emit('agentDoor.stateChanged', { state: 'open' })
    await flushPromises()
    expect(door().get('.door').text()).toBe('offen')
  })
})
