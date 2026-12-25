import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import TabBar from '@src/renderer/src/components/frame/TabBar.vue'
import type { SessionStatus } from '@src/shared/session'

const sessionTab = (id: string) => ({ content: { kind: 'session' as const, id: sid(id), reading: false } })

/** Vier Tabs: der lose mit dem Raster, je einer mit Session a und b, vorn ein Workspace-Tab mit c und d. */
async function mountBar() {
  const mounted = mountWithApp(TabBar, { attach: true })
  const sessions = useSessionsStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  sessions.sessions = [
    session({ id: 'a', title: 'Ticket 92', status: 'running' }),
    session({ id: 'b', title: 'Review', status: 'free' }),
    session({ id: 'c', title: 'Vorn', status: 'running' }),
    session({ id: 'd', title: 'Daneben', status: 'running' })
  ]
  await viewTabs.openInNewTab(sessionTab('a'))
  await viewTabs.openInNewTab(sessionTab('b'))
  await viewTabs.showWorkspace()
  await viewOpen.open(sessionTab('c').content)
  await viewOpen.open(sessionTab('d').content)
  await flushPromises()
  const set = async (statuses: Record<string, SessionStatus>) => {
    sessions.sessions = sessions.sessions!.map((one) => ({ ...one, status: statuses[one.id] ?? one.status }))
    await flushPromises()
  }
  return { ...mounted, view, set }
}

const tabsOf = (wrapper: Awaited<ReturnType<typeof mountBar>>['wrapper']) => wrapper.findAll('[role="tab"]')

afterEach(() => {
  vi.useRealTimers()
  liveText.value = ''
})

describe('TabBar: „braucht dich“ am Tab (app-rahmen/97)', () => {
  it('zeigt Punkt und Wort am Tab, dessen Session dich braucht; läuft, frei und beendet zeigen nichts', async () => {
    const { wrapper, set } = await mountBar()
    expect(wrapper.find('.tab-status').exists()).toBe(false)
    await set({ a: 'needs-you', b: 'ended' })
    const [, first, second] = tabsOf(wrapper)
    const status = first!.get('.tab-status')
    expect(status.attributes('aria-hidden')).toBe('true')
    expect(status.classes()).toContain('status-needs-you')
    expect(status.find('.status-dot').exists()).toBe(true)
    expect(status.get('.tab-status-word').text()).toBe('braucht dich')
    expect(status.get('.tab-status-count').text()).toBe('1')
    expect(first!.attributes('aria-label')).toBe('Ticket 92, Tab, braucht dich, Tab 2 von 4')
    expect(first!.attributes('title')).toBe('Ticket 92, braucht dich')
    expect(second!.find('.tab-status').exists()).toBe(false)
  })

  it('zählt mehrere Sessions eines Workspace-Tabs: „2 brauchen dich“, die Zahl für den schmalen Tab', async () => {
    const { wrapper, set } = await mountBar()
    await set({ c: 'needs-you', d: 'needs-you' })
    const front = tabsOf(wrapper).at(-1)!
    expect(front.attributes('aria-selected')).toBe('true')
    expect(front.get('.tab-status-word').text()).toBe('2 brauchen dich')
    // Schmal blendet der Container `tab` das Wort aus und die Zahl ein; Name und Tooltip behalten das Wort.
    expect(front.get('.tab-status-count').text()).toBe('2')
    expect(front.attributes('aria-label')).toBe('Workspace, 2 Felder, 2 brauchen dich, Tab 4 von 4')
    expect(front.attributes('title')).toBe('Workspace, 2 brauchen dich')
  })

  it('sagt einen Tab im Hintergrund einmal an, gebündelt; der vordere sagt nichts', async () => {
    const { set } = await mountBar()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await set({ c: 'needs-you' })
    vi.advanceTimersByTime(1000)
    expect(liveText.value).toBe('')
    await set({ a: 'needs-you' })
    vi.advanceTimersByTime(500)
    await set({ b: 'needs-you' })
    expect(liveText.value).toBe('')
    vi.advanceTimersByTime(1000)
    expect(liveText.value).toBe('Ticket 92 und Review brauchen dich')
  })

  it('sagt einen einzelnen Tab mit seinem Titel an', async () => {
    const { set } = await mountBar()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await set({ b: 'needs-you' })
    vi.advanceTimersByTime(1000)
    expect(liveText.value).toBe('Review braucht dich')
  })

  it('ein später geöffneter Tab sagt beim Erscheinen nichts, danach wie jeder andere', async () => {
    const { set } = await mountBar()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const sessions = useSessionsStore()
    sessions.sessions = [...sessions.sessions!, session({ id: 'e', title: 'Später', status: 'running' })]
    const workspace = useViewTabsStore().frontTab!.id
    await useViewTabsStore().openInNewTab(sessionTab('e'))
    await useViewTabsStore().showTab(workspace)
    await flushPromises()
    vi.advanceTimersByTime(1000)
    expect(liveText.value).toBe('')
    await set({ e: 'needs-you' })
    vi.advanceTimersByTime(1000)
    expect(liveText.value).toBe('Später braucht dich')
  })

  it('sagt beim ersten Laden nichts, auch wenn ein Tab dich schon braucht', async () => {
    mountWithApp(TabBar, { attach: true })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const viewTabs = useViewTabsStore()
    await viewTabs.openInNewTab(sessionTab('a'))
    await viewTabs.showWorkspace()
    useSessionsStore().sessions = [session({ id: 'a', title: 'Ticket 92', status: 'needs-you' })]
    await flushPromises()
    vi.advanceTimersByTime(1000)
    expect(liveText.value).toBe('')
  })
})
