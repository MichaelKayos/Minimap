import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import WorkContextMcp from '@src/renderer/src/components/work-contexts/WorkContextMcp.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import type { McpBinding } from '@src/shared/work-contexts/mcp-access'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'

// Lokaler MCP-Zugang in der Rechteansicht (M15, Ticket 69).

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const t1 = sid('11111111-1111-4111-8111-111111111111')
const waiting: McpBinding = {
  id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12',
  session: t1,
  state: 'waiting',
  created: 1,
  config: '/daten/wc.json'
}

const goal = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b', section: 'goal', text: 'Git-Leiste bauen' }
const secret = { id: '5e1f0a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2c', section: 'decisions', text: 'Geheime Notiz' }
const layouts = [
  { section: 'goal', kind: 'goal' as const, name: 'Ziel', hidden: false, base: true },
  { section: 'decisions', kind: 'decisions' as const, name: 'Entscheidungen', hidden: false, base: true }
]
const rights = [
  { section: 'goal', role: 'read' as const, confirm: false, export: true },
  { section: 'decisions', role: 'private' as const, confirm: false, export: false }
]

async function mount(bindings: McpBinding[][]) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSessionsStore().sessions = [{ id: t1, cwd: '/a', lastActivity: 1, archived: false, title: 'Bugfix' }]
  let read = 0
  const { wrapper, api } = mountWithApp(WorkContextMcp, {
    pinia,
    props: { id },
    api: {
      workContextMcp: {
        bindings: () => Promise.resolve(bindings[Math.min(read++, bindings.length - 1)]!),
        activate: () => Promise.resolve({ value: waiting }),
        revoke: () => Promise.resolve({ value: { ...waiting, state: 'revoked' as const } }),
        grant: () => Promise.resolve({ value: { grant: id } })
      },
      workContexts: {
        read: () =>
          Promise.resolve({
            value: {
              id,
              projectId: 'p',
              title: 'Git-Leiste',
              revision: 3,
              created: 1,
              updated: 1,
              entries: [goal, secret],
              conflicts: []
            }
          }),
        structure: () => Promise.resolve({ value: layouts }),
        access: () => Promise.resolve({ value: { sections: rights, grants: [] } })
      },
      clipboard: { writeText: () => Promise.resolve({ ok: true }) }
    }
  })
  await flushPromises()
  return { wrapper, api }
}
const button = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper'], text: string) =>
  wrapper.findAll('button').find((item) => item.text() === text)

describe('Lokales MCP in der Rechteansicht (Ticket 69)', () => {
  it('zeigt für eine laufende Session ohne Start mit Zugang nur das Wort, kein Aktivieren', async () => {
    const { wrapper, api } = await mount([[]])
    expect(wrapper.text()).toContain('Lokales MCP')
    expect(wrapper.find('option').text()).toBe('Bugfix')
    expect(wrapper.text()).toContain('Erst mit neuem Start')
    expect(button(wrapper, 'Aktivieren')).toBeUndefined()
    expect(api.workContextMcp.activate).not.toHaveBeenCalled()
  })

  it('aktiviert eine mit Zugang gestartete Session ausdrücklich neu und zeigt den Zustand als Wort', async () => {
    const ended = { ...waiting, state: 'ended' as const, config: undefined }
    const { wrapper, api } = await mount([[ended], [waiting]])
    expect(wrapper.text()).toContain('Bugfix · Getrennt')
    await button(wrapper, 'Aktivieren')?.trigger('click')
    await flushPromises()
    expect(api.workContextMcp.activate).toHaveBeenCalledWith({ session: t1 })
    expect(wrapper.text()).toContain('Bugfix · Wartet auf Verbindung')
  })

  it('gibt eine verbundene Bindung für diesen Stand frei und widerruft sie', async () => {
    const connected = { ...waiting, state: 'connected' as const, config: undefined }
    const { wrapper, api } = await mount([[connected]])
    expect(wrapper.text()).toContain('Verbunden')
    await button(wrapper, 'Freigeben')?.trigger('click')
    expect(api.workContextMcp.grant).toHaveBeenCalledWith({ id, binding: waiting.id, use: 'target' })
    await flushPromises()
    await wrapper.find('[aria-label="MCP-Zugang für Bugfix widerrufen"]').trigger('click')
    expect(api.workContextMcp.revoke).toHaveBeenCalledWith({ binding: waiting.id })
  })

  it('bietet ohne Verbindung den Textweg: kopiert nur den für Agenten lesbaren Grundkontext und sagt „Kopiert“', async () => {
    const ended = { ...waiting, state: 'ended' as const, config: undefined }
    const { wrapper, api } = await mount([[ended]])
    await button(wrapper, 'Als Text kopieren')?.trigger('click')
    await flushPromises()
    const copied = String(api.clipboard.writeText.mock.calls[0]?.[0])
    expect(copied).toContain('Git-Leiste bauen')
    expect(copied).not.toContain('Geheime Notiz')
    expect(wrapper.text()).toContain('Kopiert')
  })

  it('bietet den Textweg auch einer noch nicht aktivierten Session, einer verbundenen nicht', async () => {
    const { wrapper } = await mount([[]])
    expect(button(wrapper, 'Als Text kopieren')).toBeDefined()
    const connected = { ...waiting, state: 'connected' as const, config: undefined }
    const linked = await mount([[connected]])
    expect(button(linked.wrapper, 'Als Text kopieren')).toBeUndefined()
  })
})
