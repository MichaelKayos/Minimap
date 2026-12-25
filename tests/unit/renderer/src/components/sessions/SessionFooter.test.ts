import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import type { Session, Subagent } from '@src/shared/session'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import SessionFooter from '@src/renderer/src/components/sessions/SessionFooter.vue'
import { sid } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'

type Props = { sessionId?: SessionId; sessions: Session[]; reading?: boolean }

function footer(props: Props) {
  const pinia = createPinia()
  setActivePinia(pinia)
  return mountWithApp(SessionFooter, { props, pinia }).wrapper
}

const finished = session({
  id: 's1',
  title: 'Fertige Session',
  status: 'free',
  location: 'background',
  model: 'claude-opus-5'
})

const path = 'C:/repos/app.worktrees/board-12'

function knownWorktree(extra: Partial<WorktreeView> = {}): WorktreeView {
  return {
    path,
    branch: 'minimap/board/12-karte',
    base: 'main',
    owner: { kind: 'none' },
    state: { kind: 'clean' },
    since: 0,
    ...extra
  }
}

const kinds = ['provider', 'session-worktree', 'model', 'origin', 'subagent-count', 'ticket']

/** Die Angaben der Fußzeile in ihrer Reihenfolge, je ihre Art. */
const items = (wrapper: ReturnType<typeof footer>) =>
  wrapper.findAll('.session-footer > .item').map((item) => item.classes().find((name) => kinds.includes(name)))

describe('SessionFooter', () => {
  it('nennt Anbieter, Model und Herkunft in fester Reihenfolge, als Gruppe mit Namen (sessions/65)', () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [finished] })
    const group = wrapper.get('footer.session-footer')
    expect(group.attributes('role')).toBe('group')
    expect(group.attributes('aria-label')).toBe('Angaben zur Session')
    expect(items(wrapper)).toEqual(['provider', 'model', 'origin', 'ticket'])
    expect(wrapper.get('.model').text()).toBe('claude-opus-5')
    expect(wrapper.get('.model').attributes('title')).toBe('Modell')
    expect(wrapper.get('.origin').text()).toBe('Hintergrund')
    expect(wrapper.get('.origin').attributes('title')).toBe('Läuft im Hintergrund.')
    // Das Statuswort steht in der Kopfzeile, nicht hier.
    expect(wrapper.find('.status-word').exists()).toBe(false)
  })

  it('nennt nach dem Anbieter, dass das Konto in diesem Projekt aus ist (mehrere-konten/19)', async () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [finished] })
    useProviderSettingsStore().current = { folderAccounts: [] } as never
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.provider + .account-off').text()).toBe('Konto in diesem Projekt aus')
  })

  it('zeigt Worktree, Zustand als Wort und Branch (worktree-management/08)', async () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [{ ...finished, worktree: path }] })
    expect(wrapper.find('.worktree-state').exists()).toBe(false)
    useWorktreesStore().worktrees = [
      knownWorktree({
        owner: { kind: 'ticket', feature: 'board', number: '12' },
        state: { kind: 'ahead', commits: 3 }
      })
    ]
    await nextTick()
    expect(wrapper.get('.worktree-name').text()).toBe('board-12')
    expect(wrapper.get('.worktree-state').text()).toBe('3 Commits voraus')
    expect(wrapper.get('.worktree-branch').text()).toBe('minimap/board/12-karte')
  })

  it('im Worktree steht der Worktree an Stelle der Herkunft, nach dem Anbieter', async () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [{ ...finished, worktree: path }] })
    useWorktreesStore().worktrees = [knownWorktree()]
    await nextTick()
    expect(wrapper.find('.origin').exists()).toBe(false)
    expect(items(wrapper).slice(0, 3)).toEqual(['provider', 'session-worktree', 'model'])
    expect(wrapper.find('.model').exists()).toBe(true)
  })

  it('ein Klick auf den Worktree öffnet seine Ansicht; ein unbekannter ist kein Weg (worktree-management/22)', async () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [{ ...finished, worktree: path }] })
    expect(wrapper.find('button.worktree-link').exists()).toBe(false)
    expect(wrapper.get('.worktree-name').text()).toBe('board-12')
    useWorktreesStore().worktrees = [knownWorktree()]
    await nextTick()
    const link = wrapper.get('button.worktree-link')
    expect(link.find('.worktree-name').text()).toBe('board-12')
    await link.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'worktree', path })
  })

  it('ein entfernter Worktree steht als Zustand ohne Namen da, der im schmalen Feld bleibt (worktree-management/11)', () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [{ ...finished, worktreeRemoved: true }] })
    const worktree = wrapper.get('.session-worktree')
    expect(worktree.classes()).not.toContain('stateless')
    expect(worktree.get('.worktree-state').text()).toBe('Worktree entfernt')
    expect(worktree.find('.worktree-name').exists()).toBe(false)
  })

  it('ohne Worktree keine Angaben dazu', () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [finished] })
    expect(wrapper.find('.session-worktree').exists()).toBe(false)
    expect(wrapper.find('.worktree-branch').exists()).toBe(false)
  })

  it('eine fehlende Angabe fehlt ganz, ohne „–“ (sessions/65)', () => {
    const wrapper = footer({
      sessionId: sid('s1'),
      sessions: [session({ id: 's1', title: 'X', status: 'free', location: 'terminal' })]
    })
    expect(wrapper.find('.origin').exists()).toBe(false)
    expect(wrapper.find('.model').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('–')
  })

  it('mit Herkunft ihr Wort, der Tooltip erklärt sie', () => {
    const wrapper = footer({ sessionId: sid('s1'), sessions: [{ ...finished, origin: 'vscode' }] })
    expect(wrapper.get('.origin').text()).toBe('VS Code · Hintergrund')
    expect(wrapper.get('.origin').attributes('title')).toBe(
      'Herkunft: in der VS-Code-Erweiterung gestartet. Läuft im Hintergrund.'
    )
  })

  it('eine Session des Autopiloten mit „automatisch“, im Worktree an Stelle der Herkunft (always-on-agents/06)', () => {
    const automatic = { ...finished, origin: 'cli' as const, automatic: true as const }
    expect(
      footer({ sessionId: sid('s1'), sessions: [automatic] })
        .get('.origin')
        .text()
    ).toBe('CLI · Hintergrund · automatisch')
    const inWorktree = footer({ sessionId: sid('s1'), sessions: [{ ...automatic, worktree: path }] })
    expect(inWorktree.get('.origin').text()).toBe('automatisch')
  })

  it('nennt 30 Subagents, Namen und Status im Tooltip je Zeile (L4, U5)', () => {
    const subagents: Subagent[] = Array.from({ length: 30 }, (_, n) => ({
      id: `b${29 - n}`,
      name: `general-purpose · Aufgabe ${29 - n} ${'lang '.repeat(3).trim()}`,
      status: n === 0 ? 'running' : 'finished'
    }))
    const wrapper = footer({ sessionId: sid('s1'), sessions: [{ ...finished, subagents }] })
    const count = wrapper.get('.subagent-count')
    expect(count.text()).toBe('30 Subagents')
    const lines = count.attributes('title')!.split('\n')
    expect(lines).toHaveLength(30)
    expect(lines[0]).toMatch(/^general-purpose · Aufgabe 29 .* · läuft$/)
    expect(lines[1]).toMatch(/ · fertig$/)
    // Keine eigene Zeile für die Liste.
    expect(wrapper.find('.subagents').exists()).toBe(false)
  })

  it('ohne Subagents keine Zahl, in der Leseansicht auch mit keine (sie hat eine eigene Zeile)', () => {
    expect(
      footer({ sessionId: sid('s1'), sessions: [finished] })
        .find('.subagent-count')
        .exists()
    ).toBe(false)
    const subagents: Subagent[] = [{ id: 'a', name: 'Suche', status: 'running' }]
    const reading = footer({ sessionId: sid('s1'), sessions: [{ ...finished, subagents }], reading: true })
    expect(reading.find('.subagent-count').exists()).toBe(false)
    expect(reading.text()).not.toContain('Subagent')
  })

  it('zeigt den Anbieter als neutrales Zeichen mit Namen für Claude und Gemini', () => {
    const claude = footer({ sessionId: sid('s1'), sessions: [finished] }).get('.provider-icon')
    expect(claude.attributes('aria-label')).toBe('Claude')
    const gemini = footer({
      sessionId: sid('s1'),
      sessions: [{ ...finished, providerId: 'gemini', model: 'gemini-4-neon-high' }]
    }).get('.provider-icon')
    expect(gemini.attributes('aria-label')).toBe('Gemini')
    expect(gemini.text()).toBe('✦')
  })

  it('die neue Session ohne ID: die Fußzeile steht schon da, ohne Angaben (sessions/65)', () => {
    const wrapper = footer({ sessions: [] })
    const empty = wrapper.get('footer.session-footer')
    expect(wrapper.findAll('.item')).toHaveLength(0)
    // Eine leere Gruppe mit Namen sagte Vorlesern nichts.
    expect(empty.attributes('aria-hidden')).toBe('true')
    expect(empty.attributes('role')).toBeUndefined()
    expect(empty.attributes('aria-label')).toBeUndefined()
  })
})
