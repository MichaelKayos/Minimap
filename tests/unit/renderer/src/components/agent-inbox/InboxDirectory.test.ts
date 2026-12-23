import { afterEach, describe, it, expect, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { agentMark, displayState } from '@src/renderer/src/agent-inbox/profiles'
import InboxDirectory from '@src/renderer/src/components/agent-inbox/InboxDirectory.vue'
import { usePageFiltersStore } from '@src/renderer/src/stores/page-filters'
import { useViewStore } from '@src/renderer/src/stores/view'
import { profilePresets, presetRights } from '@src/shared/agent-inbox/profile-presets'
let mounted: VueWrapper | undefined
afterEach(() => mounted?.unmount())
describe('Agentenverzeichnis', () => {
  it('führt ein genehmigtes temporäres Postfach, filtert und öffnet eine adressierte Unterhaltung', async () => {
    const request = {
      actor: 'agent:builder',
      provider: 'Codex',
      role: 'Bau',
      name: 'Build',
      capabilities: ['build'],
      targets: ['human:owner'],
      rights: ['read']
    }
    const grants = [
      { state: 'approved', requested: request },
      { state: 'revoked', requested: { ...request, actor: 'agent:old' } }
    ]
    const { wrapper, pinia } = mountWithApp(InboxDirectory, {
      api: { inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants } }) } }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = snapshot([message(1)])
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(4)
    expect(wrapper.get('tbody button').text()).toContain('architekt')
    await wrapper.get('th button').trigger('click')
    expect(wrapper.get('tbody button').text()).toContain('tester')
    await wrapper.get('select').setValue('Codex')
    expect(wrapper.findAll('tbody tr')).toHaveLength(1)
    await wrapper.get('tbody button').trigger('click')
    expect(wrapper.get('.agent-detail').text()).toContain('Nur Postfach')
    expect(wrapper.find('[data-agent-pause]').exists()).toBe(false)
    await wrapper.get('.agent-detail .primary').trigger('click')
    expect(wrapper.emitted('write')).toEqual([['agent:builder']])
    expect(useInboxDelivery(pinia).snapshot.deliveries).toHaveLength(0)
  })
  it('zeigt bei einer Einzelpause nur den betroffenen Agenten pausiert', async () => {
    const { wrapper, pinia } = mountWithApp(InboxDirectory, {
      api: { inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } }) } }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = snapshot([message(1)])
    const delivery = useInboxDelivery(pinia)
    delivery.snapshot = { ...delivery.snapshot, pausedAgents: ['tester'] }
    await flushPromises()
    expect(wrapper.findAll('[data-state=paused]')).toHaveLength(1)
    expect(wrapper.get('[data-state=paused]').element.closest('tr')?.textContent).toContain('tester')
  })
  it('pausiert und setzt einen Agenten im Profil fort (app-rahmen/88); ein temporäres Postfach hat keine', async () => {
    const manageChain = vi.fn().mockResolvedValue({ ok: true })
    const { wrapper, pinia } = mountWithApp(InboxDirectory, {
      attach: true,
      api: {
        inbox: { manageChain },
        inboxAccess: { list: vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } }) }
      }
    })
    mounted = wrapper
    useInboxStore(pinia).snapshot = snapshot([message(1)])
    const delivery = useInboxDelivery(pinia)
    await flushPromises()
    const open = async (name: string) => {
      await wrapper
        .findAll('tbody button')
        .find((button) => button.text().includes(name))!
        .trigger('click')
    }
    await open('tester')
    await wrapper.get('[data-agent-pause]').trigger('click')
    await flushPromises()
    expect(manageChain).toHaveBeenLastCalledWith({ action: 'agent', recipient: 'tester', paused: true })
    delivery.snapshot = { ...delivery.snapshot, pausedAgents: ['tester'] }
    await flushPromises()
    expect(wrapper.get('.agent-detail dd').text()).toBe('Pausiert')
    expect(wrapper.get('[data-agent-pause]').text()).toBe('Fortsetzen')
    await wrapper.get('[data-agent-pause]').trigger('click')
    await flushPromises()
    expect(manageChain).toHaveBeenLastCalledWith({ action: 'agent', recipient: 'tester', paused: false })
  })
  it('trennt Verfügbarkeit, lokale Zeichen und gewünschte Rechte', () => {
    const agent = snapshot([message(1)]).profiles[0]!
    expect(displayState(agent, false, false, false)).toBe('available')
    expect(displayState(agent, true, false, false)).toBe('paused')
    expect(displayState(agent, false, true, false)).toBe('busy')
    expect(displayState(agent, false, false, true)).toBe('offline')
    expect(displayState({ ...agent, activation: 'manual' }, false, false, false)).toBe('manual')
    expect(displayState({ ...agent, activation: 'disabled' }, false, false, false)).toBe('disabled')
    expect(agentMark('builder', true)).toEqual({ symbol: '◆', accent: 'neutral' })
    expect(profilePresets.chiefOfStaff).toEqual(['chief-of-staff', 'coordination'])
    expect(profilePresets.orchestrator).toEqual(['orchestrator', 'coordination'])
    expect(
      (
        [
          'architecture',
          'review',
          'test',
          'implementation',
          'research',
          'documentation',
          'coordination',
          'chiefOfStaff',
          'orchestrator'
        ] as const
      ).filter((key) => presetRights(key) === 'workspace')
    ).toEqual(['implementation', 'documentation'])
  })
  it('Strg+F fokussiert auf dem Reiter „Agenten“ das eigene Suchfeld, solange die Inbox vorn liegt (suche/07)', async () => {
    const list = vi.fn().mockResolvedValue({ value: { trust: 'approval', grants: [] } })
    const { wrapper, pinia } = mountWithApp(InboxDirectory, { api: { inboxAccess: { list } }, attach: true })
    mounted = wrapper
    const search = wrapper.get('input[type="search"]')
    expect(search.attributes('aria-keyshortcuts')).toBe('Control+F')
    expect(wrapper.get('.search-field kbd').text()).toBe('Ctrl+F')
    expect(usePageFiltersStore(pinia).has('inbox')).toBe(true)
    const ctrlF = () => {
      const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })
      document.body.dispatchEvent(event)
      return event
    }
    expect(ctrlF().defaultPrevented).toBe(false)
    await useViewStore(pinia).navigate([{ type: 'park' }, { type: 'page', kind: 'inbox' }])
    expect(ctrlF().defaultPrevented).toBe(true)
    await flushPromises()
    expect(document.activeElement).toBe(search.element)
  })
})
