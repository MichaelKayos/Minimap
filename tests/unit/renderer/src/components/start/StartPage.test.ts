import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { RecentEnvironment } from '@src/shared/environment'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { SANDBOX_FAILURES, type SandboxReply } from '@src/shared/sandbox/model'
import { receiveNotice } from '@src/renderer/src/frame/window-notices'
import { useStartReportStore } from '@src/renderer/src/stores/start-report'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'

const env = (name: string, extra: Partial<RecentEnvironment> = {}): RecentEnvironment => ({
  name,
  path: `/projekte/${name}`,
  openedAt: Date.parse('2026-12-01T10:00:00Z'),
  ...extra
})

const mountPage = async (
  recent: RecentEnvironment[] = [env('Nordlicht'), env('Westlicht')],
  overrides: Parameters<typeof mountWithApp>[1] = {}
) => {
  const mounted = mountWithApp(StartPage, {
    attach: true,
    api: {
      environments: { recent: () => Promise.resolve(recent) },
      sessions: { overviews: () => Promise.resolve({ '/projekte/Nordlicht': { count: 3, status: 'running' } }) }
    },
    ...overrides
  })
  await flushPromises()
  return mounted
}

describe('StartPage', () => {
  it('zeigt Titel, Intro, Logo und je Ordner eine Karte mit Name, Pfad, Zahl der Sessions und Status', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.get('h1').text()).toBe('Startseite')
    expect(wrapper.get('.intro').text()).toBe(de.start.intro)
    expect(wrapper.find('.logo').exists()).toBe(true)
    const cards = wrapper.findAll('button.card')
    expect(cards).toHaveLength(2)
    expect(cards[0]!.get('.name').text()).toBe('Nordlicht')
    expect(cards[0]!.get('.path').text()).toBe('/projekte/Nordlicht')
    expect(cards[0]!.get('.card-details').text()).toContain('3 Sessions')
    expect(cards[0]!.get('.status-word').text()).toBe(de.status.session.running)
    // Ohne Übersicht keine Zahl (L3).
    expect(cards[1]!.get('.card-details').text()).not.toContain('Session')
    wrapper.unmount()
  })

  it('meldet „bedienbar“ erst nach dem Laden der Liste, nicht davor (performance/03)', async () => {
    let load: (list: RecentEnvironment[]) => void = () => undefined
    const recent = new Promise<RecentEnvironment[]>((resolve) => (load = resolve))
    const { wrapper, pinia } = mountWithApp(StartPage, {
      attach: true,
      api: { environments: { recent: () => recent }, sessions: { overviews: () => Promise.resolve({}) } }
    })
    const store = useStartReportStore(pinia)
    const usable = vi.spyOn(store, 'markUsable')
    await flushPromises()
    expect(usable).not.toHaveBeenCalled()

    load([env('Nordlicht')])
    await flushPromises()

    expect(usable).toHaveBeenCalledOnce()
    expect(wrapper.findAll('button.card')).toHaveLength(1)
    wrapper.unmount()
  })

  it('lädt, bis die Liste da ist, und sagt es leer, wenn es keinen Ordner gibt', async () => {
    const pending = mountWithApp(StartPage, { api: { environments: { recent: () => new Promise(() => undefined) } } })
    expect(pending.wrapper.text()).toContain(de.start.loadingEnvironments)

    const { wrapper } = await mountPage([])
    expect(wrapper.get('.empty-title').text()).toBe(de.start.noEnvironments)
    expect(wrapper.get('.empty').text()).toContain('Ctrl+Shift+O')
    wrapper.unmount()
  })

  it('zeigt einen Ladefehler statt der Karten, und „Erneut versuchen“ lädt neu', async () => {
    const recent = vi
      .fn()
      .mockRejectedValueOnce(new Error('kaputt'))
      .mockResolvedValue([env('Nordlicht')])
    const { wrapper } = mountWithApp(StartPage, {
      api: { environments: { recent }, sessions: { overviews: () => Promise.resolve({}) } }
    })
    await flushPromises()
    const failure = wrapper.get('.state.error')
    expect(failure.attributes('role')).toBe('alert')
    expect(failure.text()).toContain('Die Liste ließ sich nicht laden')
    expect(wrapper.find('button.card').exists()).toBe(false)
    await failure.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.state.error').exists()).toBe(false)
    expect(wrapper.findAll('button.card')).toHaveLength(1)
  })

  it('nennt zuerst, wie viele Ordner dich brauchen', async () => {
    const { wrapper, api } = await mountPage()
    expect(wrapper.find('.need-you').exists()).toBe(false)
    api.emit('sessions.overviewsChanged', {
      '/projekte/Nordlicht': { count: 1, status: 'needs-you' },
      '/projekte/Westlicht': { count: 2, status: 'needs-you' }
    })
    await flushPromises()
    expect(wrapper.get('.need-you').text()).toBe('2 Ordner brauchen dich')
    wrapper.unmount()
  })

  it('öffnet einen Ordner mit Klick auf die Karte und sperrt die Karten währenddessen', async () => {
    let finish!: () => void
    const open = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const { wrapper } = await mountPage(undefined, {
      api: {
        environments: { recent: () => Promise.resolve([env('Nordlicht')]), open },
        sessions: { overviews: () => Promise.resolve({}) }
      }
    })
    await wrapper.get('button.card').trigger('click')
    expect(open).toHaveBeenCalledWith('/projekte/Nordlicht')
    expect(wrapper.get('button.card').attributes('aria-busy')).toBe('true')
    expect(wrapper.get('button.card').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain(de.start.opening)
    finish()
    await flushPromises()
    expect(wrapper.get('button.card').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('zeigt, wenn sich ein Ordner nicht öffnen ließ, einen Hinweis und lässt die Karten', async () => {
    const { wrapper } = await mountPage(undefined, {
      api: {
        environments: {
          recent: () => Promise.resolve([env('Nordlicht')]),
          open: () => Promise.reject(new Error('nein'))
        },
        sessions: { overviews: () => Promise.resolve({}) }
      }
    })
    await wrapper.get('button.card').trigger('click')
    await flushPromises()
    expect(wrapper.get('.notice.error').attributes('role')).toBe('alert')
    expect(wrapper.get('.notice.error').text()).toContain('Der Ordner ließ sich nicht öffnen')
    expect(wrapper.findAll('button.card')).toHaveLength(1)
    await wrapper.get('.notice.error button').trigger('click')
    expect(wrapper.find('.notice.error').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt die Meldung des Hauptprozesses und schließt sie', async () => {
    const { wrapper } = await mountPage()
    receiveNotice({ message: 'Dieser Ordner lässt sich nicht öffnen.', detail: 'ENOENT' })
    await flushPromises()
    const notice = wrapper.get('.window-notice')
    expect(notice.text()).toContain('Dieser Ordner lässt sich nicht öffnen.')
    expect(notice.get('.notice-detail').text()).toBe('ENOENT')
    expect(notice.attributes('role')).toBe('alert')
    await notice.get('button').trigger('click')
    expect(wrapper.find('.window-notice').exists()).toBe(false)
    wrapper.unmount()
  })

  it('ein ruhiger Hinweis (erstes Verbergen, ADR 0025) kommt als status, nicht als alert', async () => {
    const { wrapper } = await mountPage()
    receiveNotice({ message: 'Minimap läuft weiter.', calm: true })
    await flushPromises()
    expect(wrapper.get('.window-notice').attributes('role')).toBe('status')
    wrapper.unmount()
  })

  describe('Entfernen und Rückgängig', () => {
    it('entfernt nur aus der Liste, nennt es und holt es auf „Rückgängig“ zurück', async () => {
      const { wrapper, api } = await mountPage()
      await wrapper.get('button[aria-label="Nordlicht aus der Liste entfernen"]').trigger('click')
      expect(api.environments.forget).toHaveBeenCalledWith('/projekte/Nordlicht')
      await flushPromises()
      const undo = wrapper.get('.undo')
      expect(undo.attributes('role')).toBe('status')
      expect(undo.text()).toContain('Nordlicht aus der Liste entfernt.')
      // Die neue Liste meldet der Hauptprozess; ohne Fokus in der Liste bleibt der Fokus, wo er ist.
      api.emit('environments.recentChanged', [env('Westlicht')])
      await flushPromises()
      expect(wrapper.findAll('button.card').map((card) => card.get('.name').text())).toEqual(['Westlicht'])

      await undo.get('button').trigger('click')
      expect(api.environments.restore).toHaveBeenCalledWith({ path: '/projekte/Nordlicht' })
      expect(wrapper.find('.undo').exists()).toBe(false)
      wrapper.unmount()
    })

    it('lässt „Rückgängig“ nach acht Sekunden verschwinden', async () => {
      vi.useFakeTimers()
      try {
        const { wrapper } = await mountPage()
        await wrapper.get('button[aria-label="Nordlicht aus der Liste entfernen"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('.undo').exists()).toBe(true)
        await vi.advanceTimersByTimeAsync(8000)
        expect(wrapper.find('.undo').exists()).toBe(false)
        wrapper.unmount()
      } finally {
        vi.useRealTimers()
      }
    })

    it('Entf auf einer Karte entfernt sie, die neue Liste des Hauptprozesses gilt, und der Fokus bleibt in ihr', async () => {
      const { wrapper, api } = await mountPage()
      const cards = wrapper.findAll('button.card')
      ;(cards[0]!.element as HTMLElement).focus()
      await cards[0]!.trigger('keydown', { key: 'Delete' })
      expect(api.environments.forget).toHaveBeenCalledWith('/projekte/Nordlicht')
      await flushPromises()
      api.emit('environments.recentChanged', [env('Westlicht')])
      await flushPromises()
      expect(wrapper.findAll('button.card').map((card) => card.get('.name').text())).toEqual(['Westlicht'])
      expect(document.activeElement).toBe(wrapper.get('button.card').element)
      wrapper.unmount()
    })
  })

  describe('Ordner nicht gefunden', () => {
    const gone = [env('Westlicht', { missing: true })]

    it('zeigt eine Karte, die nichts öffnet, und bietet das Entfernen an', async () => {
      const { wrapper, api } = await mountPage(gone)
      expect(wrapper.find('button.card').exists()).toBe(false)
      const card = wrapper.get('.card.missing')
      expect(card.get('.missing-note').text()).toBe('Ordner nicht gefunden')
      await card.get('button').trigger('click')
      expect(api.environments.forget).toHaveBeenCalledWith('/projekte/Westlicht')
      expect(api.environments.open).not.toHaveBeenCalled()
      wrapper.unmount()
    })
  })

  describe('Tastatur', () => {
    it('eine Pfeiltaste trägt den Fokus zur nächsten Karte', async () => {
      const { wrapper } = await mountPage([env('A'), env('B'), env('C')])
      const entries = wrapper.findAll('[data-entry]').map((entry) => entry.element as HTMLElement)
      expect(entries).toHaveLength(3)
      entries[0]!.focus()
      await wrapper.get('ul.cards').trigger('keydown', { key: 'ArrowDown' })
      expect(document.activeElement).toBe(entries[1])
      wrapper.unmount()
    })
  })

  it('wenn die Übersicht nicht lädt, steht ein Hinweis mit „Erneut versuchen“', async () => {
    const overviews = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({})
    const { wrapper } = await mountPage(undefined, {
      api: { environments: { recent: () => Promise.resolve([env('Nordlicht')]) }, sessions: { overviews } }
    })
    expect(wrapper.get('.overview-failed').text()).toContain(de.start.overviewFailed)
    await wrapper.get('.overview-failed button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.overview-failed').exists()).toBe(false)
    wrapper.unmount()
  })

  describe('Ordnerdialog', () => {
    const mountChoose = (choose: () => Promise<void>) =>
      mountPage(undefined, {
        api: {
          environments: { recent: () => Promise.resolve([env('Nordlicht')]), choose },
          sessions: { overviews: () => Promise.resolve({}) }
        }
      })

    it('öffnet ihn über den Knopf mit Tastenkürzel, sperrt den Knopf, solange die Auswahl läuft, und gibt ihn danach frei (auch nach Abbruch)', async () => {
      let finish!: () => void
      const choose = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
      const { wrapper } = await mountChoose(choose)
      const button = wrapper.get('button.open')
      expect(button.text()).toBe('Ordner öffnen')
      expect(button.attributes('aria-keyshortcuts')).toBe('Control+Shift+O')
      await button.trigger('click')
      expect(choose).toHaveBeenCalledOnce()
      expect(button.attributes('aria-busy')).toBe('true')
      expect(button.attributes('disabled')).toBeDefined()
      expect(button.find('.spinner').exists()).toBe(true)
      expect(wrapper.text()).toContain(de.start.opening)
      // Abbruch im Dialog löst den Aufruf ohne Fehler auf.
      finish()
      await flushPromises()
      expect(button.attributes('aria-busy')).toBeUndefined()
      expect(button.attributes('disabled')).toBeUndefined()
      expect(button.find('.spinner').exists()).toBe(false)
      expect(wrapper.find('.notice.error').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  it('zeigt auf Englisch Titel, Intro und die Zahl der Sessions englisch', async () => {
    const { wrapper } = await mountPage(undefined, {
      language: 'en',
      api: {
        environments: { recent: () => Promise.resolve([env('Nordlicht')]) },
        sessions: { overviews: () => Promise.resolve({ '/projekte/Nordlicht': { count: 3, status: 'running' } }) }
      }
    })
    expect(wrapper.get('h1').text()).toBe('Home')
    expect(wrapper.get('.intro').text()).toBe(
      'Minimap shows all Claude Code sessions in a folder. Open a folder to begin.'
    )
    expect(wrapper.get('button.open').text()).toBe('Open folder')
    expect(wrapper.get('.card-details').text()).toContain('3 sessions')
    wrapper.unmount()
  })
})

describe('Sandbox-Projekt auf der Startseite (ADR 0048)', () => {
  const mountWith = (create: () => Promise<SandboxReply>, language: 'de' | 'en' = 'de') =>
    mountPage(undefined, {
      language,
      api: {
        environments: { recent: () => Promise.resolve([env('Nordlicht')]) },
        sessions: { overviews: () => Promise.resolve({}) },
        sandbox: { create }
      }
    })

  it.each([
    ['de', de],
    ['en', en]
  ] as const)('steht auf %s neben „Ordner öffnen“, dem einzigen primären Knopf', async (language, texts) => {
    const { wrapper } = await mountWith(() => Promise.resolve({ created: true }), language)
    const buttons = wrapper.findAll('header button')
    expect(buttons.map((button) => button.text())).toEqual([texts.sandbox.create, texts.start.openFolder])
    expect(wrapper.findAll('button.primary').map((button) => button.text())).toEqual([texts.start.openFolder])
    wrapper.unmount()
  })

  it('sperrt alles Öffnen, bis die Sandbox offen ist', async () => {
    let finish!: (reply: SandboxReply) => void
    const { wrapper, api } = await mountWith(() => new Promise((resolve) => (finish = resolve)))
    const button = wrapper.get('header button')
    await button.trigger('click')
    expect(button.attributes('aria-busy')).toBe('true')
    expect(wrapper.text()).toContain(de.sandbox.creating)
    await wrapper.get('button.card').trigger('click')
    await wrapper.get('button.primary').trigger('click')
    expect(api.environments.open).not.toHaveBeenCalled()
    expect(api.environments.choose).not.toHaveBeenCalled()
    finish({ created: true })
    await flushPromises()
    expect(button.attributes('aria-busy')).toBeUndefined()
    expect(wrapper.find('.notice.error').exists()).toBe(false)
    wrapper.unmount()
  })

  it.each(SANDBOX_FAILURES)('nennt den Grund %s über der Liste', async (reason) => {
    const { wrapper } = await mountWith(() => Promise.resolve({ reason }))
    await wrapper.get('header button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.notice.error p').text()).toBe(de.sandbox.failed[reason])
    expect(wrapper.findAll('button.card')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('Änderungen der Sandboxes (sandbox-projekt/03)', () => {
  const counts = (total: number) => ({ commits: total, stashes: 0, files: 0, drafts: 0, worktrees: 0, total })

  it('zeigt die Liste sofort, die Änderungen danach und beim Zurückkommen neu', async () => {
    let answer!: (reply: ReturnType<typeof counts>) => void
    const changes = vi.fn(() => new Promise<ReturnType<typeof counts>>((resolve) => (answer = resolve)))
    const { wrapper } = await mountPage(undefined, {
      api: {
        environments: { recent: () => Promise.resolve([env('Sandbox', { sandbox: true }), env('Nordlicht')]) },
        sessions: { overviews: () => Promise.resolve({}) },
        sandbox: { changes }
      }
    })
    const card = wrapper.findAll('button.card')[0]!
    expect(card.get('.sandbox-chip').text()).toBe('Sandbox')
    expect(card.find('.changes').exists()).toBe(false)
    expect(changes).toHaveBeenCalledExactlyOnceWith('/projekte/Sandbox')
    answer(counts(0))
    await flushPromises()
    expect(card.get('.changes').text()).toBe(de.sandbox.unchanged)

    window.dispatchEvent(new Event('focus'))
    expect(changes).toHaveBeenCalledTimes(2)
    answer(counts(2))
    await flushPromises()
    expect(card.get('.changes').text()).toBe('2 Änderungen')
    wrapper.unmount()
  })
})
