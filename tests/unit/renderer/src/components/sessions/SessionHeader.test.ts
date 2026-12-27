import type { VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { openView, session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { unexpected } from '@src/shared/failure'
import type { Session } from '@src/shared/session'
import { attachBuild, fail, startBuild } from '@src/renderer/src/sessions/start-steps'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useSessionMenuStore } from '@src/renderer/src/stores/session-menu'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import { sid } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'

type Props = { sessionId?: SessionId; sessions: Session[]; reading?: boolean; pane?: string }

function header(props: Props, prepare?: (terminals: ReturnType<typeof useTerminalsStore>) => void) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const terminals = useTerminalsStore()
  prepare?.(terminals)
  const { wrapper } = mountWithApp(SessionHeader, { props, pinia })
  return { wrapper, terminals }
}

/** Öffnet ⋯ und liefert die Einträge des Menüs. */
async function menuLabels(wrapper: VueWrapper): Promise<string[]> {
  await wrapper.get('button.pane-more').trigger('click')
  const labels = wrapper.findAll('[role="menuitem"]').map((item) => item.text())
  await wrapper.get('button.pane-more').trigger('click')
  return labels
}

function menuItem(wrapper: VueWrapper, label: string) {
  return wrapper.findAll('[role="menuitem"]').find((item) => item.text() === label)!
}

const finished = session({
  id: 's1',
  title: 'Fertige Session',
  status: 'free',
  location: 'background',
  model: 'claude-opus-5'
})

describe('SessionHeader', () => {
  it('solange sie beendet wird: „wird beendet …“ mit Kreis statt des Statusworts', async () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished] })
    useNoticesStore().pendingStops.set('s1', { requestId: 1, title: 'x', phase: 'stopping' })
    await nextTick()
    const word = wrapper.get('.status-word')
    expect(word.text()).toBe('wird beendet …')
    expect(word.find('.spinner').exists()).toBe(true)
    expect(word.attributes('title')).toBe('Claude Code beendet die Session …')
  })

  it('zeigt Titel und Status ganz, in einer Zeile ohne die Angaben der Session (sessions/65)', () => {
    const { wrapper } = header({
      sessionId: sid('s1'),
      sessions: [{ ...finished, origin: 'vscode', subagents: [{ id: 'a', name: 'Suche', status: 'running' }] }]
    })
    expect(wrapper.get('h1').text()).toBe('Fertige Session')
    expect(wrapper.get('.status-word').text()).toBe('frei')
    expect(wrapper.classes()).toContain('status-free')
    // Anbieter, Model, Herkunft und Subagents stehen in der Fußzeile (SessionFooter.vue).
    expect(wrapper.find('.facts').exists()).toBe(false)
    expect(wrapper.find('.provider-badge, .provider-icon').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('claude-opus-5')
    expect(wrapper.text()).not.toContain('VS Code')
    expect(wrapper.text()).not.toContain('Subagent')
  })

  it('nennt eine unbenannte Session wie die Kachel', () => {
    const unnamed = session({
      id: 's1',
      status: 'free',
      location: 'background',
      lastMessage: 'Ich habe die Tests angesehen und zwei Fehler gefunden.'
    })
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [unnamed] })
    expect(wrapper.get('h1').text()).toMatch(/^Unbenannte Session: Ich habe die Tests angesehen und/)
  })

  it('die neue Session ohne ID: „Neue Session“, „startet“ und ausgegraute Knöpfe', () => {
    const { wrapper } = header({ sessions: [] }, (terminals) => {
      terminals.newSession = { requestId: 1, build: startBuild(0) }
    })
    expect(wrapper.get('h1').text()).toBe('Neue Session')
    expect(wrapper.get('.status-word').text()).toBe('startet')
    // Umbenennen und Beenden liegen im ⋯-Menü; bis die Session bekannt ist, ist ⋯ ausgegraut.
    expect(wrapper.get('button.pane-more').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button.split-session').attributes('disabled')).toBeDefined()
  })

  it('mit gewünschtem Namen und gescheitertem Start: der Name und „gescheitert“', () => {
    const start = startBuild(0, { name: 'Wunsch' })
    const { wrapper } = header({ sessions: [] }, (terminals) => {
      terminals.newSession = { requestId: 1, build: fail(start, 'kaputt', 1), failure: unexpected('kaputt') }
    })
    expect(wrapper.get('h1').text()).toBe('Wunsch')
    expect(wrapper.get('.status-word').text()).toBe('gescheitert')
  })

  it('scheitert nur das Anhängen einer laufenden Session, bleibt ihr Status', () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished] }, (terminals) => {
      terminals.builds.set(sid('s1'), fail(attachBuild(0), 'weg', 1))
    })
    expect(wrapper.get('.status-word').text()).toBe('frei')
    expect(wrapper.get('h1').text()).toBe('Fertige Session')
  })

  it('eine eben gestartete Session heißt „startet“, bis die Erkennung ihren Status kennt', () => {
    const { wrapper } = header(
      { sessionId: sid('s1'), sessions: [session({ id: 's1', location: 'background' })] },
      (terminals) => {
        terminals.builds.set(sid('s1'), startBuild(0, { name: 'Wunsch' }))
      }
    )
    expect(wrapper.get('h1').text()).toBe('Wunsch')
    expect(wrapper.get('.status-word').text()).toBe('startet')
  })

  it('beendet eine laufende Session über ⋯, in der Leseansicht ohne den Eintrag (app-rahmen/38)', async () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished] })
    const stop = vi.spyOn(useSessionMenuStore(), 'stop').mockResolvedValue()
    expect(await menuLabels(wrapper)).toEqual(['Umbenennen …', 'Beenden'])
    await menuItem(wrapper, 'Beenden').trigger('click')
    expect(stop).toHaveBeenCalledWith(finished)

    const reading = header({ sessionId: sid('s1'), sessions: [finished], reading: true })
    expect(await menuLabels(reading.wrapper)).not.toContain('Beenden')
  })

  it('Umbenennen im ⋯-Menü ist aus, wenn es nicht geht, und nennt den Grund', async () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [{ ...finished, location: 'terminal' }] })
    await wrapper.get('button.pane-more').trigger('click')
    const rename = menuItem(wrapper, 'Umbenennen …')
    expect(rename.attributes('aria-disabled')).toBe('true')
    expect(rename.attributes('title')).toBe('Im Terminal /rename tippen.')
  })

  it('in einer Anordnung mit mehreren Feldern: ✕ schließt das Feld, und die Kopfzeile des aktiven ist hervorgehoben', async () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished], pane: 'p1' })
    const mainView = useViewStore()
    const mainViewPanes = useViewPanesStore()
    void mainView.navigate({
      type: 'restore',
      view: openView(
        { kind: 'session', id: sid('s1'), reading: false },
        { side: 'right', content: { kind: 'file', path: 'a.md' }, active: 'base' }
      )
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('active-pane')
    expect(wrapper.get('button.close-pane').attributes('aria-label')).toBe('Feld schließen')
    expect(await menuLabels(wrapper)).toContain('Feld schließen')
    mainViewPanes.activate('p2')
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).not.toContain('active-pane')
  })
})
