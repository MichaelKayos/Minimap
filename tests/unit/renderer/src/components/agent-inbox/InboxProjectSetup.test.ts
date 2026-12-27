import { flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import InboxProjectSetup from '@src/renderer/src/components/agent-inbox/InboxProjectSetup.vue'
import InboxConnections from '@src/renderer/src/components/agent-inbox/InboxConnections.vue'

const token = 'a'.repeat(64)
const preview = {
  state: 'preview',
  token,
  files: [
    { group: 'skill', path: '.minimap/inbox/skills/agent-inbox/SKILL.md', status: 'missing', content: 'Probe' },
    { group: 'protocol', path: '.minimap/inbox/PROTOCOL.md', status: 'preserved', content: 'Protokoll' }
  ]
}

describe('Einrichtung und Verbindung', () => {
  it('sendet nur die ausgewählten Komponenten mit dem Stand der Vorschau', async () => {
    const setup = vi.fn().mockResolvedValueOnce(preview).mockResolvedValueOnce({ state: 'done', count: 1 })
    const { wrapper } = mountWithApp(InboxProjectSetup, { api: { inboxAccess: { setup } } })
    // Den Einstieg gibt das Menü der Kopfzeile der Inbox (app-rahmen/88, InboxToolbar.test.ts).
    await (wrapper.vm as unknown as { open(): Promise<void> }).open()
    await flushPromises()
    expect(setup).toHaveBeenCalledWith({ action: 'preview' })
    expect(wrapper.text()).toContain('Bleibt erhalten')
    await wrapper.get('[data-install]').trigger('click')
    await flushPromises()
    expect(setup).toHaveBeenLastCalledWith({ action: 'install', token, groups: ['skill'] })
    expect(wrapper.get('[role=status]').text()).not.toBe('')
    wrapper.unmount()
  })
  it('bestätigt bei fehlendem Programm nur die Antwort des Koordinators', async () => {
    const configuration = vi.fn().mockResolvedValue({
      value: { configuration: '{}', environment: 'Test', version: 2, verified: false, installed: false }
    })
    const list = vi.fn().mockResolvedValue({ value: { grants: [], trust: 'approval' } })
    const { wrapper } = mountWithApp(InboxConnections, {
      language: 'en',
      api: { inboxAccess: { configuration, list } }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('MCP executable missing')
    expect(wrapper.text()).not.toContain('Coordinator verified')
    await wrapper.get('[data-verify]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Coordinator verified')
    expect(wrapper.text()).not.toContain('Connection verified')
    wrapper.unmount()
  })
  it('prüft die Verbindung auf Wunsch und kopiert die Konfiguration unverändert', async () => {
    const config = '{"mcpServers":{}}'
    const configuration = vi.fn(async ({ verify }: { verify: boolean }) => ({
      value: { configuration: config, environment: 'Test', version: 2 as const, verified: verify, installed: true }
    }))
    const writeText = vi.fn().mockResolvedValue({ ok: true })
    const list = vi.fn().mockResolvedValue({ value: { grants: [], trust: 'approval' } })
    const { wrapper } = mountWithApp(InboxConnections, {
      language: 'en',
      api: { inboxAccess: { configuration, list }, clipboard: { writeText } }
    })
    await flushPromises()
    expect(configuration).toHaveBeenCalledWith({ verify: false })
    await wrapper.get('[data-copy]').trigger('click')
    expect(writeText).toHaveBeenCalledWith(config)
    await wrapper.get('[data-verify]').trigger('click')
    await flushPromises()
    expect(configuration).toHaveBeenLastCalledWith({ verify: true })
    expect(wrapper.text()).toContain('Coordinator verified · MCP executable found')
    wrapper.unmount()
  })
  it('zeigt nur die MCP-Konfiguration; die Liste „Zugriffe“ bleibt in den Inbox-Einstellungen (mcp-server/09, Q28)', async () => {
    const configuration = vi.fn().mockResolvedValue({
      value: { configuration: '{}', environment: 'Test', version: 2, verified: false, installed: true }
    })
    const list = vi.fn().mockResolvedValue({ value: { grants: [], trust: 'approval' } })
    const { wrapper } = mountWithApp(InboxConnections, { api: { inboxAccess: { configuration, list } } })
    await flushPromises()
    expect(wrapper.text()).toContain('MCP-Konfiguration')
    expect(wrapper.text()).not.toContain('Zugriffe')
    expect(list).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
