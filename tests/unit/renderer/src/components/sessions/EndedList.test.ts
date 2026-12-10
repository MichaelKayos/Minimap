import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import { readableError } from '../../../../../../src/renderer/src/shell/readable-error'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useTerminalsStore } from '../../../../../../src/renderer/src/stores/terminals'
import EndedList from '../../../../../../src/renderer/src/components/sessions/EndedList.vue'

const ended = (id: string, fields: Parameters<typeof session>[0] = {}) =>
  session({ id, title: `Session ${id}`, status: 'ended', location: 'nowhere', lastActivity: Date.now(), ...fields })

function mountList(sessions?: ReturnType<typeof session>[]) {
  const pinia = createPinia()
  const store = useSessionsStore(pinia)
  if (sessions) store.sessions = sessions
  const mounted = mountWithApp(EndedList, { pinia })
  return { ...mounted, store, terminals: useTerminalsStore(pinia) }
}

describe('EndedList', () => {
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
    terminals.resumeFailures.set('a', { kind: 'cli-failed', message: 'Kein Platz.' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.failure').text()).toBe('Fortsetzen nicht möglich: Kein Platz.')
    expect(wrapper.get('.failure').attributes('role')).toBe('alert')
    // Die Art steht am Element, für Tests über das echte IPC (technik/164).
    expect(wrapper.get('.failure').attributes('data-failure-kind')).toBe('cli-failed')
  })

  it('verwirft die Meldungen, wenn man die Liste verlässt', () => {
    const { wrapper, terminals } = mountList([ended('a')])
    terminals.resumeFailures.set('a', { kind: 'cli-failed', message: 'Kein Platz.' })
    wrapper.unmount()
    expect(terminals.resumeFailures.has('a')).toBe(false)
  })

  it('meldet „back“ mit dem Zurück-Knopf', async () => {
    const { wrapper } = mountList([])
    await wrapper.get('button.back').trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
  })
})
