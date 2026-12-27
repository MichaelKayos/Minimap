import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RightSidebarContent from '@src/renderer/src/components/frame/RightSidebarContent.vue'
import StudioSidebarCard from '@src/renderer/src/components/studio/StudioSidebarCard.vue'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { single } from '@src/renderer/src/frame/layout'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { emptyStudio, type StudioEntry } from '@src/shared/studio/model'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const prototype = (id: string, sessionId?: string): StudioEntry => ({
  kind: 'editable',
  file: `f-${id}`,
  version: 'v',
  id,
  name: 'Kundenliste',
  createdAt: '2026-12-12T09:00:00.000Z',
  source: { kind: 'file', path: 'web/kunden.html' },
  openNotes: 0,
  ...(sessionId !== undefined && { session: sid(sessionId) })
})

async function card(
  entry: StudioEntry,
  { language = 'de', inPane = false, frame = false }: { language?: 'de' | 'en'; inPane?: boolean; frame?: boolean } = {}
) {
  const { wrapper, api } = frame
    ? mountWithApp(RightSidebarContent, { attach: true, language, props: { sessions: [] } })
    : mountWithApp(StudioSidebarCard, { attach: true, language })
  mounted = wrapper
  if (inPane) await useViewStore().switchWorkspace(single('p1', { kind: 'session', id: sid('s-1'), reading: false }))
  api.browser.restore.mockResolvedValue({ tabs: [], active: 0, draft: null })
  api.browser.openTab.mockResolvedValue({ documentEpoch: 1 })
  useSessionsStore().sessions = [session({ id: 's-1', title: 'Kunden bauen', status: 'running', location: 'app' })]
  useTerminalsStore().openIds = [sid('s-1')]
  const studio = useStudioStore()
  studio.snapshot = { ...emptyStudio(1), prototypes: [entry] }
  studio.open(entry.id)
  await flushPromises()
  return { wrapper, studio }
}

describe('Rechte Seitenleiste im Studio ohne gezeigte Session (design-studio/16)', () => {
  it('nennt eine als Feld offene Session mit Status als Wort und „Im Feld öffnen“', async () => {
    const { wrapper } = await card(prototype('pr-a', 's-1'), { inPane: true })
    expect(wrapper.find('strong').text()).toBe('Kunden bauen')
    expect(wrapper.find('.muted').text()).toBe('läuft')
    await wrapper.find('button.open-in-pane').trigger('click')
    await flushPromises()
    expect(useViewStore().page).toBeUndefined()
    expect(useViewStore().activePane).toBe('p1')
  })

  it('bietet ohne Session „Session zuordnen …“ und „Neue Session …“ an, ohne Primärknopf neben der Seite', async () => {
    const { wrapper, studio } = await card(prototype('pr-b'))
    const assign = vi.spyOn(studio, 'showAssign')
    const newSession = vi.spyOn(studio, 'newSessionFor').mockImplementation(() => undefined)
    expect(wrapper.find('strong').text()).toBe('Keine Session')
    expect(wrapper.text()).toContain('Kundenliste')
    expect(wrapper.findAll('button.primary')).toHaveLength(0)
    await wrapper.find('button.assign').trigger('click')
    expect(assign).toHaveBeenCalledWith('pr-b')
    expect(studio.dialog).toEqual({ kind: 'assign', id: 'pr-b' })
    await wrapper.find('button.new-session').trigger('click')
    expect(newSession).toHaveBeenCalledWith('pr-b')
  })

  it('spricht Englisch mit denselben Schlüsseln', async () => {
    const { wrapper } = await card(prototype('pr-b'), { language: 'en' })
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Assign session …', 'New session …'])
  })

  it('steht im Rahmen als rechte Seitenleiste des Studios (`pageAside.studio`) und geht mit dem Studio (erweiterungen/36)', async () => {
    const { wrapper } = await card(prototype('pr-b'), { frame: true })
    expect(useViewStore().page).toBe('studio')
    // Die Seitenleiste lädt erst beim Zeigen (`load`).
    await vi.waitFor(() => expect(wrapper.find('.studio-sidebar-card').exists()).toBe(true))
    usePluginStates().setEnabled('design-studio', false)
    await flushPromises()
    expect(wrapper.find('.studio-sidebar-card').exists()).toBe(false)
  })
})
