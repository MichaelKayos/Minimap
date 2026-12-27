import { useViewStore } from '@src/renderer/src/stores/view'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { readableError } from '@src/renderer/src/errors/readable-error'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import EndedList from '@src/renderer/src/components/sessions/EndedList.vue'
import { flushPromises } from '@vue/test-utils'
import { native } from '@src/shared/contract/native'
import { sid } from '@tests/fakes/session-id'

/** Ein fester Zeitpunkt: Mit Date.now() je Aufruf lag „b“ manchmal eine Millisekunde später und rückte vor. */
const NOW = Date.now()
const ended = (id: string, fields: Parameters<typeof session>[0] = {}) =>
  session({ id, title: `Session ${id}`, status: 'ended', location: 'nowhere', lastActivity: NOW, ...fields })

function mountList(sessions?: ReturnType<typeof session>[]) {
  const pinia = createPinia()
  const store = useSessionsStore(pinia)
  if (sessions) store.sessions = sessions
  const mounted = mountWithApp(EndedList, { pinia })
  return { ...mounted, store, terminals: useTerminalsStore(pinia) }
}

describe('EndedList', () => {
  // Aus dem E2E-Fall „zeigt die Kürzel in den Tooltips“ (testing/45).
  it('der Knopf zurück nennt im Tooltip das Kürzel zum Raster', () => {
    const { wrapper } = mountList([])
    expect(wrapper.get('button.back').attributes('title')).toBe('Zurück zu den Sessions (Ctrl+Shift+R)')
  })

  it('zeigt „wird geladen“, solange es keine Liste gibt', () => {
    const { wrapper } = mountList()
    expect(wrapper.get('h1').text()).toBe('Beendet')
    expect(wrapper.text()).toContain('Sessions werden geladen …')
  })

  it('sagt, wenn es nichts Beendetes gibt', () => {
    const { wrapper } = mountList([session({ location: 'app', status: 'free' })])
    expect(wrapper.get('.notice').text()).toBe('Keine beendeten Sessions.')
  })

  it('zeigt den Fehler als Meldung', async () => {
    const { wrapper, store } = mountList()
    store.failure = readableError(new Error('kaputt'))
    await wrapper.vm.$nextTick()
    const notice = wrapper.get('.notice')
    expect(notice.attributes('role')).toBe('alert')
    expect(notice.text()).toContain('Die Sessions ließen sich nicht laden:')
  })

  it('listet nur beendete, nicht archivierte Sessions, die neueste zuerst', () => {
    const { wrapper } = mountList([
      ended('alt', { lastActivity: 1_000 }),
      ended('neu', { lastActivity: 5_000 }),
      ended('archiv', { archived: true }),
      session({ id: 'läuft', title: 'Läuft', location: 'app', status: 'free' })
    ])
    expect(wrapper.findAll('.name').map((name) => name.text())).toEqual(['Session neu', 'Session alt'])
  })

  it('übergeht den Statusfilter der Zähler und zeigt so viele wie „Beendet (n)“ (app-rahmen/74)', async () => {
    const codex = { providerId: 'codex' } as const
    const { wrapper } = mountList([
      ended('a', { ...codex, lastActivity: 2_000 }),
      ended('b', { lastActivity: 1_000 }),
      session({ id: 'c', location: 'app', status: 'needs-you' })
    ])
    const filters = useSessionFilters()
    filters.selection.status = ['needs-you']
    filters.selection.provider = 'codex'
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('.name').map((name) => name.text())).toEqual(['Session a'])
    filters.selection.provider = ''
    filters.selection.kind = 'terminal'
    await wrapper.vm.$nextTick()
    expect(wrapper.findAll('.name').map((name) => name.text())).toEqual(['Session a', 'Session b'])
    filters.selection.kind = 'native'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.notice').text()).toBe('Keine Session passt zu den Filtern.')
  })

  it('„Filtern“ hat kein Feld Status und meldet einen reinen Statusfilter nicht als aktiv (app-rahmen/74)', async () => {
    const { wrapper } = mountList([ended('a')])
    const filters = useSessionFilters()
    filters.selection.status = ['needs-you', 'running']
    await wrapper.vm.$nextTick()
    const labels = wrapper.findAll('.session-filter-options label').map((label) => label.text())
    expect(labels.some((label) => label.startsWith('Status'))).toBe(false)
    expect(wrapper.get('.session-filters summary').text()).toBe('Filtern')
    filters.selection.kind = 'native'
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.session-filters summary').text()).toBe('Filter aktiv')
    expect(filters.selection.status).toEqual(['needs-you', 'running'])
  })

  it('zeigt Zeit und letzte Nachricht je Eintrag', () => {
    const { wrapper } = mountList([
      ended('a', { lastMessage: 'Fertig.', lastActivity: new Date(2026, 0, 2, 9, 30).getTime() })
    ])
    const time = wrapper.get('time')
    expect(time.attributes('datetime')).toBe(new Date(2026, 0, 2, 9, 30).toISOString())
    expect(time.attributes('title')).toBeTruthy()
    expect(wrapper.get('.last-message').text()).toBe('Fertig.')
  })

  it('lässt die Zeile der letzten Nachricht weg, wenn es keine gibt', () => {
    const { wrapper } = mountList([ended('a')])
    expect(wrapper.find('.last-message').exists()).toBe(false)
  })

  it('öffnet einen Eintrag in der Leseansicht', async () => {
    const { wrapper } = mountList([ended('a')])
    await wrapper.get('button.title').trigger('click')
    expect(useViewStore().activeReading).toBe('a')
  })

  it('hat je Eintrag „Umbenennen“ und „Fortsetzen“', async () => {
    const { wrapper, api } = mountList([ended('a')])
    expect(wrapper.find('button.rename').exists()).toBe(true)
    api.sessions.resume.mockResolvedValue({ outcome: 'elsewhere' })
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Fortsetzen')!
      .trigger('click')
    expect(api.sessions.resume).toHaveBeenCalledWith('a')
  })

  it('zeigt die Meldung eines gescheiterten Fortsetzens unter dem Eintrag', async () => {
    const { wrapper, terminals } = mountList([ended('a')])
    terminals.resumeFailures.set(sid('a'), { kind: 'cli-failed', message: 'Kein Platz.' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.failure').text()).toBe('Fortsetzen nicht möglich: Kein Platz.')
    expect(wrapper.get('.failure').attributes('role')).toBe('alert')
    // Die Art steht am Element, für Tests über das echte IPC (reliability/09).
    expect(wrapper.get('.failure').attributes('data-failure-kind')).toBe('cli-failed')
  })

  it('verwirft die Meldungen, wenn man die Liste verlässt', () => {
    const { wrapper, terminals } = mountList([ended('a')])
    terminals.resumeFailures.set(sid('a'), { kind: 'cli-failed', message: 'Kein Platz.' })
    wrapper.unmount()
    expect(terminals.resumeFailures.has(sid('a'))).toBe(false)
  })

  it('meldet „back“ mit dem Zurück-Knopf', async () => {
    const { wrapper } = mountList([])
    await wrapper.get('button.back').trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
  })

  // native-agent-sessions/81: Archivieren steht an einer beendeten Agenten-Session neben dem Löschen.
  it('archiviert eine beendete Agenten-Session aus der Liste', async () => {
    const agent = 'c80d23f9-41e1-46e6-9375-bdf46fff93be'
    const { wrapper, api } = mountList([ended(agent, { kind: 'native' }), ended('terminal')])
    const calls: string[] = []
    api.answer(native.archive, (id) => (calls.push(id), { value: true as const }))
    const archive = wrapper.findAll('button').filter((button) => button.text() === 'Archivieren')
    expect(archive).toHaveLength(1)
    await archive[0]!.trigger('click')
    await flushPromises()
    expect(calls).toEqual([agent])
    expect(wrapper.findAll('button').map((button) => button.text())).toContain('Verlauf lokal löschen')
  })
})
