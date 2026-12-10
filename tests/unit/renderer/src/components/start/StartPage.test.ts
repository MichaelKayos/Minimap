import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { RecentEnvironment } from '@src/shared/environment'
import { de } from '@src/shared/i18n/de'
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
  it('zeigt Titel, Intro und Logo für den ersten Start', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.get('h1').text()).toBe('Startseite')
    expect(wrapper.get('.intro').text()).toBe(de.start.intro)
    expect(wrapper.find('.logo').exists()).toBe(true)
    wrapper.unmount()
  })

  it('zeigt je Ordner eine Karte mit Name, Pfad, Zahl der Sessions und Status', async () => {
    const { wrapper } = await mountPage()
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

  it('meldet „bedienbar“ erst nach dem Laden der Liste, nicht davor (technik/151)', async () => {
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
    await notice.get('button').trigger('click')
    expect(wrapper.find('.window-notice').exists()).toBe(false)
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

      await undo.get('button').trigger('click')
      expect(api.environments.restore).toHaveBeenCalledWith({ path: '/projekte/Nordlicht' })
      expect(wrapper.find('.undo').exists()).toBe(false)
      wrapper.unmount()
    })

    it('übernimmt die neue Liste, die der Hauptprozess meldet', async () => {
      const { wrapper, api } = await mountPage()
      api.emit('environments.recentChanged', [env('Westlicht')])
      await flushPromises()
      expect(wrapper.findAll('button.card').map((card) => card.get('.name').text())).toEqual(['Westlicht'])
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

    it('zeigt, wenn das Entfernen scheitert, einen Hinweis und kein „Rückgängig“', async () => {
      const { wrapper } = await mountPage(undefined, {
        api: {
          environments: {
            recent: () => Promise.resolve([env('Nordlicht')]),
            forget: () => Promise.reject(new Error('gesperrt'))
          },
          sessions: { overviews: () => Promise.resolve({}) }
        }
      })
      await wrapper.get('button.forget').trigger('click')
      await flushPromises()
      expect(wrapper.get('.notice.error').text()).toContain('nicht aus der Liste entfernen')
      expect(wrapper.find('.undo').exists()).toBe(false)
      wrapper.unmount()
    })

    it('Entf auf einer Karte entfernt sie, und der Fokus bleibt in der Liste', async () => {
      const { wrapper, api } = await mountPage()
      const cards = wrapper.findAll('button.card')
      ;(cards[0]!.element as HTMLElement).focus()
      await cards[0]!.trigger('keydown', { key: 'Delete' })
      expect(api.environments.forget).toHaveBeenCalledWith('/projekte/Nordlicht')
      await flushPromises()
      api.emit('environments.recentChanged', [env('Westlicht')])
      await flushPromises()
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

    it('zählt einen fehlenden Ordner nicht unter denen, die dich brauchen', async () => {
      const { wrapper, api } = await mountPage(gone)
      api.emit('sessions.overviewsChanged', { '/projekte/Westlicht': { count: 1, status: 'needs-you' } })
      await flushPromises()
      expect(wrapper.find('.need-you').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('Tastatur', () => {
    it('Pfeile, Pos1 und Ende gehen durch Karten, Tab-Ziele bleiben', async () => {
      const { wrapper } = await mountPage([env('A'), env('B'), env('C')])
      const entries = wrapper.findAll('[data-entry]').map((entry) => entry.element as HTMLElement)
      expect(entries).toHaveLength(3)
      entries[0]!.focus()
      await wrapper.get('ul.cards').trigger('keydown', { key: 'ArrowDown' })
      expect(document.activeElement).toBe(entries[1])
      await wrapper.get('ul.cards').trigger('keydown', { key: 'End' })
      expect(document.activeElement).toBe(entries[2])
      await wrapper.get('ul.cards').trigger('keydown', { key: 'ArrowDown' })
      expect(document.activeElement).toBe(entries[2])
      await wrapper.get('ul.cards').trigger('keydown', { key: 'Home' })
      expect(document.activeElement).toBe(entries[0])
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

  it('öffnet den Ordnerdialog über den Knopf mit Tastenkürzel', async () => {
    const { wrapper, api } = await mountPage()
    const open = wrapper.get('button.open')
    expect(open.text()).toBe('Ordner öffnen')
    expect(open.attributes('aria-keyshortcuts')).toBe('Control+Shift+O')
    await open.trigger('click')
    expect(api.environments.choose).toHaveBeenCalled()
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

    it('sperrt den Knopf, solange die Auswahl läuft, und gibt ihn danach frei (auch nach Abbruch)', async () => {
      let finish!: () => void
      const choose = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
      const { wrapper } = await mountChoose(choose)
      const button = wrapper.get('button.open')
      await button.trigger('click')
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

    it('zeigt einen Hinweis, wenn das Öffnen scheitert, und gibt den Knopf frei', async () => {
      const { wrapper } = await mountChoose(() => Promise.reject(new Error('nein')))
      await wrapper.get('button.open').trigger('click')
      await flushPromises()
      expect(wrapper.get('.notice.error').attributes('role')).toBe('alert')
      expect(wrapper.get('.notice.error').text()).toContain('Der Ordner ließ sich nicht öffnen')
      expect(wrapper.get('button.open').attributes('disabled')).toBeUndefined()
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
