import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { unexpected } from '@src/shared/failure'
import type { TileSession } from '@src/renderer/src/sessions/raster-tiles'
import { attachBuild, fail, startBuild } from '@src/renderer/src/sessions/start-steps'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSessionMenuStore } from '@src/renderer/src/stores/session-menu'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import SessionTile from '@src/renderer/src/components/sessions/SessionTile.vue'
import { FURTHER, twoAccounts } from '../../accounts.testutil'
import { sid, sids } from '@tests/fakes/session-id'

/** Eine Kachel mit eigenem Store, den der Test vorher füllt. */
function tile(
  shown: TileSession,
  options: { provisional?: boolean; prepare?: (terminals: ReturnType<typeof useTerminalsStore>) => void } = {}
) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const terminals = useTerminalsStore()
  options.prepare?.(terminals)
  const { wrapper } = mountWithApp(SessionTile, {
    props: { session: shown, ...(options.provisional ? { provisional: true } : {}) },
    pinia
  })
  return { wrapper, terminals }
}

const running = session({
  id: 's1',
  title: 'Startseite entwerfen',
  status: 'running',
  location: 'background',
  origin: 'cli'
})

describe('SessionTile', () => {
  it('zeigt den Namen des Worktrees direkt nach dem Status, ohne Worktree nichts (worktree-management/08)', () => {
    const inWorktree = tile({ ...running, worktree: 'C:/repos/app.worktrees/board-12' }).wrapper
    const facts = inWorktree.get('.facts')
    expect(facts.classes()).toContain('with-worktree')
    expect(facts.findAll(':scope > *').map((child) => child.classes()[0])).toEqual([
      'status-word',
      'worktree',
      'model',
      undefined
    ])
    expect(inWorktree.get('.worktree-name').text()).toBe('board-12')
    // Vorgelesen mit dem Wort davor, das Zeichen allein sagt es nicht.
    expect(inWorktree.get('.worktree .visually-hidden').text()).toBe('Worktree')
    expect(inWorktree.find('.worktree svg').exists()).toBe(true)
    // Die Fußzeile bleibt: Herkunft, kein Worktree dort.
    expect(inWorktree.get('.tile-meta').text()).not.toContain('board-12')

    const plain = tile(running).wrapper
    expect(plain.get('.facts').classes()).not.toContain('with-worktree')
    expect(plain.find('.worktree').exists()).toBe(false)
  })

  it('zeigt das Model kurz, ganz im Tooltip (sessions/40)', () => {
    const { wrapper } = tile(
      session({ title: 'Review', status: 'needs-you', location: 'background', model: 'claude-sonnet-5-5' })
    )
    const model = wrapper.get('.model')
    expect(model.text()).toBe('sonnet-5-5')
    expect(model.attributes('title')).toBe('claude-sonnet-5-5')
    expect(wrapper.get('.status-word').text()).toBe('braucht dich')
    expect(wrapper.classes()).toContain('status-needs-you')
    // Nur „braucht dich“ atmet, im Takt der Wanduhr.
    expect(wrapper.attributes('style')).toMatch(/--pulse-delay: -?\d+ms/)
  })

  it('öffnet über den Titel und über die Kachel', async () => {
    const { wrapper } = tile(running)
    const open = wrapper.get('button.open-session')
    expect(open.attributes('aria-label')).toBe('Session öffnen: Startseite entwerfen')
    await open.trigger('click')
    expect(wrapper.emitted('open')).toHaveLength(1)
    await wrapper.trigger('click')
    expect(wrapper.emitted('open')).toEqual([[false], [false]])
  })

  it('meldet bei Mod+Klick und Mittelklick einen neuen Tab (app-rahmen/92)', async () => {
    const { wrapper } = tile(running)
    // Cmd unter macOS, Strg sonst: beide gedrückt trifft jedes System.
    await wrapper.get('button.open-session').trigger('click', { button: 0, ctrlKey: true, metaKey: true })
    await wrapper.trigger('auxclick', { button: 1 })
    await wrapper.trigger('auxclick', { button: 2 })
    expect(wrapper.emitted('open')).toEqual([[true], [true]])
  })

  it('ohne bekannten Ort lässt sie sich nicht öffnen', async () => {
    const { wrapper } = tile(session({ title: 'Irgendwo' }))
    expect(wrapper.find('button.open-session').exists()).toBe(false)
    expect(wrapper.classes()).not.toContain('openable')
    await wrapper.trigger('click')
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('zeigt auf einer wartenden Kachel genau einmal „Wartet auf Verbindung …“, bis sie dran ist (Feinschliff 21, T15)', async () => {
    const { wrapper, terminals } = tile(running, {
      prepare: (terminals) => {
        terminals.openIds = sids('s1')
        terminals.builds.set(sid('s1'), attachBuild(0))
      }
    })
    // Die echte Schlange: Unter Windows hängen zwei zugleich an, die dritte wartet.
    terminals.setTileOrder(sids('x', 'y', 's1'))
    for (const id of sids('x', 'y', 's1')) void terminals.attachTurn(terminals.turnKey(id, 0))
    await flushPromises()
    expect(terminals.waitsForTurn(sid('s1'))).toBe(true)
    expect(wrapper.classes()).toContain('has-live')
    expect(wrapper.text().split('Wartet auf Verbindung …')).toHaveLength(2)
    const surface = wrapper.get('.live .surface')
    expect(surface.attributes('role')).toBe('status')
    expect(surface.find('button').exists()).toBe(false)
    // Die Zeile darüber sagt den Status, nicht das Warten.
    expect(wrapper.get('.status-word').text()).toBe('läuft')

    terminals.attachDone(terminals.turnKey(sid('x'), 0))
    await flushPromises()
    expect(wrapper.text()).not.toContain('Wartet auf Verbindung')
    expect(wrapper.get('.surface').text()).toBe('Terminal wird verbunden …')
  })

  it('ohne Fläche, sobald das Terminal sein Bild zeigt', async () => {
    const { wrapper, terminals } = tile(running, {
      prepare: (terminals) => {
        terminals.openIds = sids('s1')
      }
    })
    expect(wrapper.get('.surface').text()).toBe('Terminal wird verbunden …')
    terminals.builds.set(sid('s1'), {
      ...attachBuild(0),
      steps: attachBuild(0).steps.map((step) => ({ ...step, state: 'done' as const }))
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.surface').exists()).toBe(false)
    expect(wrapper.find('.live').exists()).toBe(true)
  })

  it('zeigt bei gesperrtem Helfer in der Kachel „Neu verbinden“ ohne Alarm', async () => {
    const { wrapper, terminals } = tile(running, {
      prepare: (store) => {
        store.openIds = sids('s1')
        store.buildStarted(sid('s1'))
        store.buildProgress(sid('s1'), 'restart-blocked', 0)
      }
    })
    const surface = wrapper.get('.surface')
    expect(surface.attributes('role')).toBe('status')
    expect(surface.get('.step').text()).toBe('Verbindung verloren')
    expect(surface.get('button').text()).toBe('Neu verbinden')
    await surface.get('button').trigger('click')
    expect(terminals.attempts.get(sid('s1'))).toBe(1)
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('zeigt „Verbinden gescheitert“ mit Knopf, der neu anhängt, ohne die Session zu öffnen', async () => {
    const { wrapper, terminals } = tile(running, {
      prepare: (terminals) => {
        terminals.openIds = sids('s1')
        terminals.builds.set(sid('s1'), fail(attachBuild(0), 'claude attach endete', 1))
      }
    })
    const retryAttach = vi.spyOn(terminals, 'retryAttach').mockImplementation(() => {})
    const surface = wrapper.get('.surface.failed')
    expect(surface.attributes('role')).toBe('alert')
    expect(surface.get('.step').text()).toBe('Verbinden gescheitert')
    const retry = surface.get('button')
    expect(retry.text()).toBe('Erneut versuchen')
    expect(wrapper.classes()).toContain('failed')
    await retry.trigger('click')
    expect(retryAttach).toHaveBeenCalledWith('s1')
    expect(wrapper.emitted('open')).toBeUndefined()
  })

  it('eine neue Session ohne ID: „Neue Session“, „startet“, und nach dem Scheitern startet der Knopf neu', async () => {
    const start = startBuild(0)
    const { wrapper, terminals } = tile(
      { ...session({ status: 'free' }), id: '' },
      {
        provisional: true,
        prepare: (terminals) => {
          terminals.newSession = { requestId: 1, build: start }
        }
      }
    )
    expect(wrapper.get('h2').text()).toBe('Neue Session')
    expect(wrapper.get('.status-word').text()).toBe('startet')
    expect(wrapper.get('.surface').text()).toBe('Startordner wird geprüft …')
    // Eine startende Session hat noch keine Knöpfe, keine Zeit und keine Herkunft.
    expect(wrapper.find('.heading-actions').exists()).toBe(false)
    expect(wrapper.find('time').exists()).toBe(false)
    expect(wrapper.find('.location').exists()).toBe(false)

    terminals.newSession = { requestId: 1, build: fail(start, 'kaputt', 1), failure: unexpected('kaputt') }
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.status-word').text()).toBe('gescheitert')
    const retryNewSession = vi.spyOn(useNewSessionStore(), 'retryNewSession').mockResolvedValue()
    await wrapper.get('.surface button').trigger('click')
    expect(retryNewSession).toHaveBeenCalled()
  })

  it('zeigt ✎ und ■ nicht, wenn die Session außerhalb der App läuft', () => {
    for (const hostApp of [undefined, 'vscode'] as const) {
      const { wrapper } = tile(session({ title: 'Fremd', status: 'running', location: 'terminal', hostApp }))
      expect(wrapper.find('.heading-actions').exists()).toBe(false)
    }
  })

  it('zeigt ✎ und ■ bei einer Session in der App', () => {
    const { wrapper } = tile(session({ title: 'Eigen', status: 'needs-you', location: 'app' }))
    expect(wrapper.find('.rename').exists()).toBe(true)
    expect(wrapper.find('.stop-session').exists()).toBe(true)
  })

  it('solange sie beendet wird: „wird beendet …“ mit Kreis statt des Statusworts, der Schritt im Tooltip', async () => {
    const { wrapper } = tile(running)
    useNoticesStore().pendingStops.set('s1', { requestId: 1, title: 'x', phase: 'disconnecting' })
    await flushPromises()
    const word = wrapper.get('.status-word')
    expect(word.text()).toBe('wird beendet …')
    expect(word.classes()).toContain('busy')
    expect(word.find('.spinner').exists()).toBe(true)
    expect(word.attributes('title')).toBe('Die Terminalverbindung wird getrennt …')
  })

  it.each([
    ['autopilot', 'Autopilot'],
    ['workflow', 'Workflow'],
    ['automation', 'Automatisierung'],
    ['inbox', 'Inbox']
  ] as const)('zeigt den Starter %s an der Kachel', (starter, word) => {
    const { wrapper } = tile(session({ title: 'Ticket', status: 'free', location: 'app', automatic: true, starter }))
    expect(wrapper.get('.location').text()).toBe(word)
  })

  it('zeigt automatisch auch bei angehängter Session ohne Herkunftssymbol', () => {
    const { wrapper } = tile(session({ title: 'Ticket', status: 'free', location: 'app', automatic: true }))
    expect(wrapper.get('.location').text()).toBe('automatisch')
    expect(wrapper.find('.location svg').exists()).toBe(false)
  })

  it('ohne Herkunft keine `.location`, die Fußzeile bleibt (sessions/40)', () => {
    const { wrapper } = tile(session({ title: 'Ohne', status: 'free', location: 'terminal' }))
    expect(wrapper.find('.location').exists()).toBe(false)
    expect(wrapper.find('.tile-meta').exists()).toBe(true)
  })

  it('mit Herkunft zeigt sie Wort, Symbol und Tooltip', () => {
    const { wrapper } = tile(running)
    const location = wrapper.get('.location')
    expect(location.text()).toBe('CLI · Hintergrund')
    expect(location.find('svg').exists()).toBe(true)
    expect(location.attributes('title')).toBeTruthy()
  })

  it('nennt eine unbenannte Session nach ihrer letzten Nachricht', () => {
    const { wrapper } = tile(
      session({
        status: 'free',
        location: 'background',
        lastMessage: 'Ich habe die Tests angesehen und zwei Fehler gefunden.'
      })
    )
    const title = wrapper.get('h2').text()
    expect(title).toMatch(/^Unbenannte Session: Ich habe die Tests angesehen und/)
    expect(wrapper.get('h2').attributes('title')).toBe(title)
  })

  it('ohne Terminal sagt sie, wo die Session läuft, oder zeigt ihre letzten Nachrichten', () => {
    const elsewhere = tile(session({ title: 'Woanders', status: 'free', location: 'terminal' })).wrapper
    expect(elsewhere.get('.summary .elsewhere').text()).toBe('Läuft in einem Terminal.')
    const gone = tile(
      session({ title: 'Vorbei', status: 'free', location: 'nowhere', recentMessages: ['Eins', 'Zwei'] })
    ).wrapper
    expect(gone.get('.summary .transcript').element.textContent).toBe('Eins\nZwei')
    const background = tile(running).wrapper
    expect(background.get('.summary').find('p').exists()).toBe(false)
  })

  it('fasst die Subagents in der Fußzeile in einer Zeile zusammen, die Namen im Tooltip', () => {
    const { wrapper } = tile({
      ...running,
      subagents: [
        { id: 'a1', name: 'Explore', status: 'running' },
        { id: 'a2', name: 'Plan', status: 'finished' }
      ]
    })
    const line = wrapper.get('.tile-meta .subagents')
    expect(line.text()).toBe('2 Subagents · 1 läuft')
    expect(line.attributes('title')).toContain('Explore')
    expect(line.attributes('title')).toContain('Plan')
  })

  it('öffnet das Kontextmenü, außer auf einer startenden Kachel', async () => {
    const { wrapper } = tile(running)
    const showMenu = vi.spyOn(useSessionMenuStore(), 'showMenu').mockImplementation(() => {})
    await wrapper.trigger('contextmenu')
    expect(showMenu).toHaveBeenCalledWith(running)

    const starting = tile(
      { ...session({ status: 'free' }), id: '' },
      {
        provisional: true,
        prepare: (store) => {
          store.newSession = { requestId: 1, build: startBuild(0) }
        }
      }
    )
    const startingMenu = vi.spyOn(useSessionMenuStore(), 'showMenu').mockImplementation(() => {})
    await starting.wrapper.trigger('contextmenu')
    expect(startingMenu).not.toHaveBeenCalled()
  })

  it('zeigt im Raster das neutrale Anbieter-Badge mit Wort für Claude und Gemini', () => {
    const claudeTile = tile(running).wrapper
    const claudeBadge = claudeTile.get('.provider-badge')
    expect(claudeBadge.get('.provider-name').text()).toBe('Claude')
    expect(claudeBadge.get('.provider-icon').text()).toBe('C')

    const geminiTile = tile({ ...running, providerId: 'gemini' }).wrapper
    const geminiBadge = geminiTile.get('.provider-badge')
    expect(geminiBadge.get('.provider-name').text()).toBe('Gemini')
    expect(geminiBadge.get('.provider-icon').text()).toBe('✦')
  })
})

describe('Kontoname auf der Kachel (mehrere-konten/14)', () => {
  const badge = (wrapper: ReturnType<typeof tile>['wrapper']) => wrapper.get('.tile-meta .provider-badge')

  it('steht hinter dem Anbieter, sobald der Anbieter mehr als ein Konto hat, und folgt dem neuen Namen', async () => {
    const { wrapper } = tile({ ...running, account: FURTHER })
    expect(badge(wrapper).get('.provider-name').text()).toBe('Claude')
    const accounts = useAccountsStore()
    accounts.accounts = twoAccounts
    await flushPromises()
    expect(badge(wrapper).get('.provider-name').text()).toBe('Claude · Arbeit')
    // Gekürzt trägt der Tooltip den ganzen Namen; die Kennung steht nirgends.
    expect(badge(wrapper).attributes('title')).toBe('Claude · Arbeit')
    expect(wrapper.html()).not.toContain(FURTHER)
    accounts.accounts = [twoAccounts[0]!, { ...twoAccounts[1]!, name: 'Kunde' }]
    await flushPromises()
    expect(badge(wrapper).text()).toContain('Claude · Kunde')
    accounts.accounts = [twoAccounts[0]!]
    await flushPromises()
    expect(badge(wrapper).get('.provider-name').text()).toBe('Claude')
  })

  it('sagt „Konto in diesem Projekt aus“ nur an Sessions des ausgeschalteten Kontos und bleibt zu öffnen (mehrere-konten/19)', async () => {
    const { wrapper } = tile({ ...running, account: FURTHER })
    const settings = useProviderSettingsStore()
    settings.current = { folderAccounts: ['claude'] } as never
    await flushPromises()
    expect(wrapper.get('.tile-meta .account-off').text()).toBe('Konto in diesem Projekt aus')
    await wrapper.trigger('click')
    expect(wrapper.emitted('open')).toHaveLength(1)
    settings.current = { inheritedAccounts: [], projectUnknown: true } as never
    await flushPromises()
    expect(wrapper.get('.account-off').text()).toBe('Projekt dieses Worktrees nicht feststellbar')
    settings.current = { folderAccounts: [FURTHER] } as never
    await flushPromises()
    expect(wrapper.find('.account-off').exists()).toBe(false)
  })

  it('nennt ein Konto, das wie der Anbieter heißt, nicht doppelt', async () => {
    const { wrapper } = tile(running)
    useAccountsStore().accounts = [{ ...twoAccounts[0]!, name: 'Claude' }, twoAccounts[1]!]
    await flushPromises()
    expect(badge(wrapper).get('.provider-name').text()).toBe('Claude')
  })
})
