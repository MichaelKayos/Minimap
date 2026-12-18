import type { VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { openView, session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { unexpected } from '@src/shared/failure'
import type { Session, Subagent } from '@src/shared/session'
import { attachBuild, fail, startBuild } from '@src/renderer/src/sessions/start-steps'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useSessionMenuStore } from '@src/renderer/src/stores/session-menu'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import { sid } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'

type Props = { sessionId?: SessionId; sessions: Session[]; reading?: boolean; takeOver?: boolean; pane?: string }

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

  it('zeigt Worktree, Zustand als Wort und Branch (worktree-management/08)', async () => {
    const path = 'C:/repos/app.worktrees/board-12'
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [{ ...finished, worktree: path }] })
    expect(wrapper.find('.worktree-state').exists()).toBe(false)
    useWorktreesStore().worktrees = [
      {
        path,
        branch: 'minimap/board/12-karte',
        base: 'main',
        owner: { kind: 'ticket', feature: 'board', number: '12' },
        state: { kind: 'ahead', commits: 3 },
        since: 0
      }
    ]
    await nextTick()
    expect(wrapper.get('.worktree-name').text()).toBe('board-12')
    expect(wrapper.get('.worktree-state').text()).toBe('3 Commits voraus')
    expect(wrapper.get('.worktree-branch').text()).toBe('minimap/board/12-karte')
  })

  it('im Worktree stehen Worktree und Branch an Stelle des Orts, wie im Clickdummy', async () => {
    const path = 'C:/repos/app.worktrees/board-12'
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [{ ...finished, worktree: path }] })
    const facts = () => wrapper.findAll('.facts > .fact').map((fact) => fact.classes())
    const before = facts().length
    useWorktreesStore().worktrees = [
      {
        path,
        branch: 'minimap/board/12-karte',
        base: 'main',
        owner: { kind: 'none' },
        state: { kind: 'clean' },
        since: 0
      }
    ]
    await nextTick()
    expect(wrapper.find('.session-worktree').exists()).toBe(true)
    // Model bleibt, der Ort fällt weg, der Worktree kommt dazu.
    expect(facts().length).toBe(before)
  })

  it('ein Klick auf den Worktree öffnet seine Ansicht; ein unbekannter ist kein Weg (worktree-management/22)', async () => {
    const path = 'C:/repos/app.worktrees/board-12'
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [{ ...finished, worktree: path }] })
    expect(wrapper.find('button.worktree-link').exists()).toBe(false)
    expect(wrapper.get('.worktree-name').text()).toBe('board-12')
    useWorktreesStore().worktrees = [
      {
        path,
        branch: 'minimap/board/12-karte',
        base: 'main',
        owner: { kind: 'none' },
        state: { kind: 'clean' },
        since: 0
      }
    ]
    await nextTick()
    const link = wrapper.get('button.worktree-link')
    expect(link.find('.worktree-name').text()).toBe('board-12')
    await link.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'worktree', path })
  })

  it('ohne Worktree keine Angaben dazu', () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished] })
    expect(wrapper.find('.worktree').exists()).toBe(false)
    expect(wrapper.find('.worktree-branch').exists()).toBe(false)
  })

  it('zeigt Titel, Status und Model ganz', () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished] })
    expect(wrapper.get('h1').text()).toBe('Fertige Session')
    expect(wrapper.get('.status-word').text()).toBe('frei')
    expect(wrapper.text()).toContain('claude-opus-5')
    expect(wrapper.classes()).toContain('status-free')
  })

  it('ohne Herkunft „–“ mit dem Tooltip „Herkunft unbekannt.“ (sessions/40)', () => {
    const { wrapper } = header({
      sessionId: sid('s1'),
      sessions: [session({ id: 's1', title: 'X', status: 'free', location: 'terminal' })]
    })
    const origin = wrapper.get('.facts span[title="Herkunft unbekannt."]')
    expect(origin.text()).toBe('–')
  })

  it('mit Herkunft ihr Wort', () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [{ ...finished, origin: 'vscode' }] })
    expect(wrapper.text()).toContain('VS Code · Hintergrund')
  })

  it('eine Session des Autopiloten mit „automatisch“, im Worktree an Stelle der Herkunft (always-on-agents/06)', () => {
    const automatic = { ...finished, origin: 'cli' as const, automatic: true as const }
    expect(header({ sessionId: sid('s1'), sessions: [automatic] }).wrapper.text()).toContain(
      'CLI · Hintergrund · automatisch'
    )
    const worktree = 'C:/repos/app.worktrees/a'
    const inWorktree = header({ sessionId: sid('s1'), sessions: [{ ...automatic, worktree }] })
    expect(inWorktree.wrapper.text()).toContain('automatisch')
    expect(inWorktree.wrapper.text()).not.toContain('CLI · Hintergrund')
  })

  it('nennt 30 Subagents in der Kopfzeile, Namen und Status im Tooltip je Zeile (L4, U5)', () => {
    const subagents: Subagent[] = Array.from({ length: 30 }, (_, n) => ({
      id: `b${29 - n}`,
      name: `general-purpose · Aufgabe ${29 - n} ${'lang '.repeat(3).trim()}`,
      status: n === 0 ? 'running' : 'finished'
    }))
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [{ ...finished, subagents }] })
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
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished] })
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
    mainView.activate('p2')
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).not.toContain('active-pane')
  })

  it('meldet „Übernehmen“', async () => {
    const { wrapper } = header({ sessionId: sid('s1'), sessions: [finished], takeOver: true })
    const button = wrapper.findAll('button').find((b) => b.text() === 'Übernehmen')!
    await button.trigger('click')
    expect(wrapper.emitted('take-over')).toHaveLength(1)
  })

  it('zeigt in den Details das neutrale Anbieter-Badge mit Wort für Claude und Gemini', () => {
    const claudeHeader = header({ sessionId: sid('s1'), sessions: [finished] }).wrapper
    expect(claudeHeader.get('.provider-badge .provider-name').text()).toBe('Claude')

    const geminiHeader = header({
      sessionId: sid('s1'),
      sessions: [{ ...finished, providerId: 'gemini', model: 'gemini-4-neon-high' }]
    }).wrapper
    expect(geminiHeader.get('.provider-badge .provider-name').text()).toBe('Gemini')
    expect(geminiHeader.get('.provider-badge .provider-icon').text()).toBe('✦')
  })
})
