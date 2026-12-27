import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import SessionOverview from '@src/renderer/src/components/sessions/SessionOverview.vue'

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
const codex = { providerId: 'codex', kind: 'native', accountNumber: 1 } as const
const sessions = [
  session('a', { status: 'running' }),
  session('b', { status: 'needs-you' }),
  session('c', { status: 'free', ...codex }),
  session('d', { status: 'needs-you', ...codex }),
  session('e', { status: 'ended', location: 'nowhere', ...codex }),
  session('f', { status: 'ended', location: 'nowhere' }),
  session('g', { status: 'ended', location: 'nowhere' })
]

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function page() {
  const { wrapper } = mountWithApp(SessionOverview, {
    props: { hidden: false, environmentPath: '/repo' },
    attach: true,
    stubs: {
      SessionTile: true,
      ShellTile: true,
      NewSessionCard: true,
      InboxAttentionLinks: true,
      AutopilotButton: true
    }
  })
  mounted = wrapper
  useSessionsStore().sessions = sessions
  await flushPromises()
  return wrapper
}
const counts = (wrapper: VueWrapper) =>
  wrapper.findAll('.counts li:not(.show-all) .count-filter').map((one) => one.text().replace(/\s+/g, ' '))
const counter = (wrapper: VueWrapper, status: string) => wrapper.get(`.counts .status-${status} .count-filter`)
const endedButton = (wrapper: VueWrapper) =>
  wrapper.findAll('.list-buttons button').find((one) => one.text().includes('Beendet'))!
const shownTiles = (wrapper: VueWrapper) =>
  wrapper
    .findAll('.raster session-tile-stub')
    .filter((tile) => !tile.classes('filtered-out'))
    .map((tile) => tile.attributes('session'))

describe('Seite Sessions folgt dem Filter (app-rahmen/74)', () => {
  it('Zähler und „Beendet (n)“ zählen nur, was zu Anbieter, Art und Konto passt', async () => {
    const wrapper = await page()
    expect(counts(wrapper)).toEqual(['2 brauchen dich', '1 frei', '1 läuft'])
    expect(endedButton(wrapper).text()).toContain('Beendet (3)')
    useSessionFilters().selection.provider = 'codex'
    await flushPromises()
    expect(counts(wrapper)).toEqual(['1 braucht dich', '1 frei', '0 laufen'])
    expect(endedButton(wrapper).text()).toContain('Beendet (1)')
    // Der Status ändert die Zahlen nicht, sonst stünden die anderen Zähler auf null.
    useSessionFilters().selection.status = ['free']
    await flushPromises()
    expect(counts(wrapper)).toEqual(['1 braucht dich', '1 frei', '0 laufen'])
  })

  it('ein Klick auf einen Zähler setzt den gemeinsamen Status, ein zweiter hebt ihn auf', async () => {
    const wrapper = await page()
    const filters = useSessionFilters()
    await counter(wrapper, 'needs-you').trigger('click')
    expect(filters.selection.status).toEqual(['needs-you'])
    expect(counter(wrapper, 'needs-you').attributes('aria-pressed')).toBe('true')
    await counter(wrapper, 'running').trigger('click')
    expect(filters.selection.status).toEqual(['running'])
    await counter(wrapper, 'running').trigger('click')
    expect(filters.selection.status).toEqual([])
    // Aus dem Menü der Seitenleiste gesetzt: Die Zähler zeigen ihn gedrückt.
    filters.toggleStatus('free')
    filters.toggleStatus('needs-you')
    await flushPromises()
    expect(counter(wrapper, 'free').attributes('aria-pressed')).toBe('true')
    expect(counter(wrapper, 'needs-you').attributes('aria-pressed')).toBe('true')
    expect(counter(wrapper, 'running').attributes('aria-pressed')).toBe('false')
  })

  it('Esc und „Alle zeigen“ heben nur den Status auf, der Fokus geht an den Zähler (F14)', async () => {
    const wrapper = await page()
    const filters = useSessionFilters()
    filters.selection.provider = 'codex'
    await counter(wrapper, 'free').trigger('click')
    await wrapper.get('.overview').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(filters.selection.status).toEqual([])
    expect(filters.selection.provider).toBe('codex')
    expect(document.activeElement).toBe(counter(wrapper, 'free').element)
    await counter(wrapper, 'needs-you').trigger('click')
    await wrapper.get('.counts .show-all button').trigger('click')
    await flushPromises()
    expect(filters.selection.status).toEqual([])
    expect(document.activeElement).toBe(counter(wrapper, 'needs-you').element)
    expect(wrapper.find('.counts .show-all').exists()).toBe(false)
  })

  it('„Filter aktiv: …“ mit den Werten steht unter den Zählern, das Kreuz löscht alle', async () => {
    const wrapper = await page()
    expect(wrapper.find('.page-filter').exists()).toBe(false)
    expect(wrapper.find('.session-filters').exists()).toBe(false)
    const filters = useSessionFilters()
    filters.selection.provider = 'codex'
    filters.selection.status = ['needs-you']
    await flushPromises()
    expect(wrapper.get('.page-filter-text').text()).toBe('Filter aktiv: braucht dich, Codex')
    expect(shownTiles(wrapper)).toHaveLength(1)
    await wrapper.get('.page-filter [data-action="clear-filters"]').trigger('click')
    await flushPromises()
    expect(filters.active).toBe(false)
    expect(wrapper.find('.page-filter').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('h1.page-title').element)
    expect(shownTiles(wrapper)).toHaveLength(4)
  })

  it('passt nichts: der Satz zum reinen Statusfilter oder zu den Filtern, je mit „Filter löschen“', async () => {
    const wrapper = await page()
    const filters = useSessionFilters()
    filters.selection.status = ['unknown']
    await flushPromises()
    expect(wrapper.get('.filter-empty p').text()).toBe('Keine Sessions mit diesem Status.')
    filters.selection.provider = 'codex'
    filters.selection.status = ['running']
    await flushPromises()
    expect(wrapper.get('.filter-empty p').text()).toBe('Keine Session passt zu den Filtern.')
    await wrapper.get('.filter-empty button').trigger('click')
    await flushPromises()
    expect(filters.active).toBe(false)
    expect(wrapper.find('.filter-empty').exists()).toBe(false)
  })

  it('„Gruppieren“ bleibt auf der Seite und ordnet die Kacheln', async () => {
    const wrapper = await page()
    const select = wrapper.get('.overview-filters select')
    await select.setValue('provider')
    expect(useSessionFilters().group).toBe('provider')
  })
})
