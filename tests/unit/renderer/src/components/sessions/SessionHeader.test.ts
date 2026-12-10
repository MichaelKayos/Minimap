import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import { unexpected } from '../../../../../../src/shared/failure'
import type { Session, Subagent } from '../../../../../../src/shared/session'
import { attachBuild, fail, startBuild } from '../../../../../../src/renderer/src/sessions/start-steps'
import { useTerminalsStore } from '../../../../../../src/renderer/src/stores/terminals'
import { useSessionMenuStore } from '../../../../../../src/renderer/src/stores/session-menu'
import SessionHeader from '../../../../../../src/renderer/src/components/sessions/SessionHeader.vue'

type Props = { sessionId?: string; sessions: Session[]; reading?: boolean; takeOver?: boolean }

function header(props: Props, prepare?: (terminals: ReturnType<typeof useTerminalsStore>) => void) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const terminals = useTerminalsStore()
  prepare?.(terminals)
  const { wrapper } = mountWithApp(SessionHeader, { props, pinia })
  return { wrapper, terminals }
}

const finished = session({
  id: 's1',
  title: 'Fertige Session',
  status: 'free',
  location: 'background',
  model: 'claude-opus-5'
})

describe('SessionHeader', () => {
  it('zeigt Titel, Status und Model ganz', () => {
    const { wrapper } = header({ sessionId: 's1', sessions: [finished] })
    expect(wrapper.get('h1').text()).toBe('Fertige Session')
    expect(wrapper.get('.status-word').text()).toBe('frei')
    expect(wrapper.text()).toContain('claude-opus-5')
    expect(wrapper.classes()).toContain('status-free')
  })

  it('ohne Herkunft „–“ mit dem Tooltip „Herkunft unbekannt.“ (sessions/40)', () => {
    const { wrapper } = header({
      sessionId: 's1',
      sessions: [session({ id: 's1', title: 'X', status: 'free', location: 'terminal' })]
    })
    const origin = wrapper.get('.facts span[title="Herkunft unbekannt."]')
    expect(origin.text()).toBe('–')
  })

  it('mit Herkunft ihr Wort', () => {
    const { wrapper } = header({ sessionId: 's1', sessions: [{ ...finished, origin: 'vscode' }] })
    expect(wrapper.text()).toContain('VS Code · Hintergrund')
  })

  it('nennt 30 Subagents in der Kopfzeile, Namen und Status im Tooltip je Zeile (L4, U5)', () => {
    const subagents: Subagent[] = Array.from({ length: 30 }, (_, n) => ({
      id: `b${29 - n}`,
      name: `general-purpose · Aufgabe ${29 - n} ${'lang '.repeat(3).trim()}`,
      status: n === 0 ? 'running' : 'finished'
    }))
    const { wrapper } = header({ sessionId: 's1', sessions: [{ ...finished, subagents }] })
    const count = wrapper.get('.subagent-count')
    expect(count.text()).toBe('30 Subagents')
    const lines = count.attributes('title')!.split('\n')
    expect(lines).toHaveLength(30)
    expect(lines[0]).toMatch(/^general-purpose · Aufgabe 29 .* · läuft$/)
    expect(lines[1]).toMatch(/ · fertig$/)
    // Keine eigene Zeile für die Liste.
    expect(wrapper.find('.subagents').exists()).toBe(false)
  })

  it('ohne Subagents keine Zahl', () => {
    const { wrapper } = header({ sessionId: 's1', sessions: [finished] })
    expect(wrapper.find('.subagent-count').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Subagent')
  })

  it('nennt eine unbenannte Session wie die Kachel', () => {
    const unnamed = session({
      id: 's1',
      status: 'free',
      location: 'background',
      lastMessage: 'Ich habe die Tests angesehen und zwei Fehler gefunden.'
    })
    const { wrapper } = header({ sessionId: 's1', sessions: [unnamed] })
    expect(wrapper.get('h1').text()).toMatch(/^Unbenannte Session: Ich habe die Tests angesehen und/)
  })

  it('die neue Session ohne ID: „Neue Session“, „startet“ und ausgegraute Knöpfe', () => {
    const { wrapper } = header({ sessions: [] }, (terminals) => {
      terminals.newSession = { requestId: 1, build: startBuild(0) }
    })
    expect(wrapper.get('h1').text()).toBe('Neue Session')
    expect(wrapper.get('.status-word').text()).toBe('startet')
    expect(wrapper.get('.rename-placeholder').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button.stop').attributes('disabled')).toBeDefined()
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
    const { wrapper } = header({ sessionId: 's1', sessions: [finished] }, (terminals) => {
      terminals.builds.set('s1', fail(attachBuild(0), 'weg', 1))
    })
    expect(wrapper.get('.status-word').text()).toBe('frei')
    expect(wrapper.get('h1').text()).toBe('Fertige Session')
  })

  it('eine eben gestartete Session heißt „startet“, bis die Erkennung ihren Status kennt', () => {
    const { wrapper } = header(
      { sessionId: 's1', sessions: [session({ id: 's1', location: 'background' })] },
      (terminals) => {
        terminals.builds.set('s1', startBuild(0, { name: 'Wunsch' }))
      }
    )
    expect(wrapper.get('h1').text()).toBe('Wunsch')
    expect(wrapper.get('.status-word').text()).toBe('startet')
  })

  it('beendet eine laufende Session über den Knopf, in der Leseansicht ohne ihn', async () => {
    const { wrapper } = header({ sessionId: 's1', sessions: [finished] })
    const stop = vi.spyOn(useSessionMenuStore(), 'stop').mockResolvedValue()
    const button = wrapper.get('button.stop[title="Beenden"]')
    await button.trigger('click')
    expect(stop).toHaveBeenCalledWith(finished)

    const reading = header({ sessionId: 's1', sessions: [finished], reading: true })
    expect(reading.wrapper.find('button.stop[title="Beenden"]').exists()).toBe(false)
  })

  it('meldet „Übernehmen“', async () => {
    const { wrapper } = header({ sessionId: 's1', sessions: [finished], takeOver: true })
    const button = wrapper.findAll('button').find((b) => b.text() === 'Übernehmen')!
    await button.trigger('click')
    expect(wrapper.emitted('take-over')).toHaveLength(1)
  })
})
