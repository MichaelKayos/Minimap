import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { settingDefaults } from '@src/shared/settings'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  ({
    id,
    title: `Titel ${id}`,
    status: 'free',
    location: 'background',
    lastActivity: NOW,
    archived: false,
    ...extra
  }) as Session

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Der Baum einer Umgebung, mit gemerkten zugeklappten Zeilen aus den Einstellungen. */
async function tree(remembered: Record<string, string[]>) {
  const all = () => Promise.resolve({ ...settingDefaults(), sessionTreeCollapsed: remembered })
  const { wrapper, api } = mountWithApp(SessionTree, {
    attach: true,
    props: { environmentPath: 'C:/a' },
    api: { settings: { all } }
  })
  mounted = wrapper
  useSettingsStore().follow()
  useSessionsStore().sessions = [session('a', { status: 'needs-you' })]
  await flushPromises()
  return { wrapper, api }
}

describe('SessionTree: zugeklappte Zeilen bleiben je Umgebung', () => {
  it('zeigt nach dem Neustart zu, was zuvor zu war, mit dem Punkt der Überschrift', async () => {
    const { wrapper } = await tree({ 'C:/a': ['f:loose'] })
    await vi.waitFor(() => expect(wrapper.get('[data-key="f:loose"]').attributes('aria-expanded')).toBe('false'))
    expect(wrapper.find('[data-key="s:a"]').exists()).toBe(false)
    expect(wrapper.get('[data-key="f:loose"] .dot').classes()).toContain('status-needs-you')
  })

  it('merkt Auf- und Zuklappen in den Einstellungen', async () => {
    const { wrapper, api } = await tree({})
    await wrapper.get('[data-key="f:loose"]').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sessionTreeCollapsed', value: { 'C:/a': ['f:loose'] } })
    await flushPromises()
    await wrapper.get('[data-key="f:loose"]').trigger('click')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'sessionTreeCollapsed', value: { 'C:/a': [] } })
  })
})
