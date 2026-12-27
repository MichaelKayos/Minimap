import { useViewStore } from '@src/renderer/src/stores/view'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { readableError } from '@src/renderer/src/errors/readable-error'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import ArchiveList from '@src/renderer/src/components/sessions/ArchiveList.vue'
import { flushPromises } from '@vue/test-utils'
import { native } from '@src/shared/contract/native'
import { useNoticesStore } from '@src/renderer/src/stores/notices'

const AGENT = 'c80d23f9-41e1-46e6-9375-bdf46fff93be'

const archived = (id: string, fields: Parameters<typeof session>[0] = {}) =>
  session({ id, title: `Session ${id}`, archived: true, location: 'nowhere', lastActivity: Date.now(), ...fields })

function mountList(sessions?: ReturnType<typeof session>[]) {
  const pinia = createPinia()
  const store = useSessionsStore(pinia)
  if (sessions) store.sessions = sessions
  const mounted = mountWithApp(ArchiveList, { pinia })
  return { ...mounted, store, terminals: useTerminalsStore(pinia) }
}

describe('ArchiveList', () => {
  it('zeigt „wird geladen“, solange es keine Liste gibt', () => {
    const { wrapper } = mountList()
    expect(wrapper.get('h1').text()).toBe('Archiv')
    expect(wrapper.text()).toContain('Sessions werden geladen …')
  })

  it('sagt, wenn nichts archiviert ist', () => {
    const { wrapper } = mountList([session({ location: 'app' })])
    expect(wrapper.get('.notice').text()).toBe('Keine archivierten Sessions.')
  })

  it('zeigt den Fehler als Meldung', async () => {
    const { wrapper, store } = mountList()
    store.failure = readableError(new Error('kaputt'))
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.notice').attributes('role')).toBe('alert')
    expect(wrapper.get('.notice').text()).toContain('Die Sessions ließen sich nicht laden:')
  })

  it('listet nur Archiviertes, die neueste zuerst, mit Hinweis auf die Leseansicht', () => {
    const { wrapper } = mountList([
      archived('alt', { lastActivity: 1_000, lastMessage: 'Tschüss' }),
      archived('neu', { lastActivity: 5_000 }),
      session({ id: 'x', title: 'Nicht archiviert' })
    ])
    expect(wrapper.findAll('.name').map((name) => name.text())).toEqual(['Session neu', 'Session alt'])
    expect(wrapper.get('button.title').attributes('title')).toBe('In der Leseansicht öffnen')
    expect(wrapper.findAll('.last-message').map((message) => message.text())).toEqual(['Tschüss'])
  })

  it('öffnet einen Eintrag in der Leseansicht', async () => {
    const { wrapper } = mountList([archived('a')])
    await wrapper.get('button.title').trigger('click')
    expect(useViewStore().activeReading).toBe('a')
  })

  it('meldet „back“ mit dem Zurück-Knopf', async () => {
    const { wrapper } = mountList([])
    await wrapper.get('button.back').trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
  })

  // native-agent-sessions/81: Agenten-Sessions kommen aus dem Archiv zurück; ihr Verlauf bleibt löschbar.
  it('bietet an einer archivierten Agenten-Session Wiederherstellen und Verlauf lokal löschen', async () => {
    const { wrapper, api, store } = mountList([
      archived(AGENT, { kind: 'native', status: 'ended' }),
      archived('terminal', { status: 'ended' })
    ])
    const calls: string[] = []
    api.answer(native.unarchive, (id) => (calls.push(id), { reason: 'storage' as const }))
    const labels = wrapper.findAll('button').map((button) => button.text())
    expect(labels.filter((text) => text === 'Wiederherstellen')).toHaveLength(1)
    expect(labels.filter((text) => text === 'Verlauf lokal löschen')).toHaveLength(1)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Wiederherstellen')!
      .trigger('click')
    await flushPromises()
    expect(calls).toEqual([AGENT])
    expect(useNoticesStore().items.map(({ text }) => text)).toEqual([
      'Die Aktion ist fehlgeschlagen. Versuche es erneut.'
    ])
    expect(store.archived).toHaveLength(2)
  })
})
