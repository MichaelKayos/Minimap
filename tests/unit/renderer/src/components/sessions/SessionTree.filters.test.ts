import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'
import SessionFilters from '@src/renderer/src/components/sessions/SessionFilters.vue'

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
const sessions = [
  session('a', { status: 'running' }),
  session('b', { status: 'needs-you' }),
  session('c', { status: 'ended', providerId: 'codex', kind: 'native', accountNumber: 1 })
]

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function tree() {
  const { wrapper } = mountWithApp(SessionTree, { attach: true })
  mounted = wrapper
  useSessionsStore().sessions = sessions
  await flushPromises()
  return wrapper
}
const keys = (wrapper: VueWrapper) =>
  wrapper.findAll('#session-tree [data-key]').map((row) => row.attributes('data-key'))

describe('Session-Baum mit Filtern (app-rahmen/72)', () => {
  it('hat keine Filterzeile mehr über dem Baum und zeigt den Chip erst mit einem Filter', async () => {
    const wrapper = await tree()
    expect(wrapper.find('.session-filters').exists()).toBe(false)
    expect(wrapper.find('.filter-line').exists()).toBe(false)
    expect(keys(wrapper)).toContain('fold:f:loose')
    useSessionFilters().selection.status = ['needs-you', 'running']
    await flushPromises()
    expect(wrapper.find('.filter-line').exists()).toBe(true)
    expect(keys(wrapper)).toEqual(['f:loose', 's:b', 's:a', 'f:terminals'])
  })

  it('„beendet“ zeigt die beendeten gleich, ohne Zeile „n beendet“', async () => {
    const wrapper = await tree()
    useSessionFilters().selection.status = ['ended', 'free']
    await flushPromises()
    expect(keys(wrapper)).toEqual(['f:loose', 's:c', 'f:terminals'])
  })

  it('passt nichts: der Satz zum reinen Statusfilter oder zu den Filtern, je mit „Filter löschen“', async () => {
    const wrapper = await tree()
    const filters = useSessionFilters()
    filters.selection.status = ['free']
    await flushPromises()
    expect(wrapper.get('.empty p').text()).toBe('Keine Sessions mit diesem Status.')
    filters.selection.provider = 'codex'
    filters.selection.status = ['running']
    await flushPromises()
    expect(wrapper.get('.empty p').text()).toBe('Keine Session passt zu den Filtern.')
    await wrapper.get('.empty button').trigger('click')
    await flushPromises()
    expect(filters.active).toBe(false)
    expect(keys(wrapper)).toContain('s:a')
  })
})

describe('Auswahlfelder „Filtern“ der Liste und der Auswahl (app-rahmen/72, 74)', () => {
  it('haben kein Feld Status mehr; Anbieter und Art bleiben, die Menge der Status bleibt unberührt', async () => {
    const { wrapper } = mountWithApp(SessionFilters)
    mounted = wrapper
    const filters = useSessionFilters()
    filters.selection.status = ['needs-you', 'running']
    await flushPromises()
    expect(wrapper.findAll('select')).toHaveLength(2)
    await wrapper.findAll('select').at(-1)!.setValue('native')
    expect(filters.selection.kind).toBe('native')
    expect(filters.selection.status).toEqual(['needs-you', 'running'])
  })
})
