import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp, type MountOptions } from '../../mount'
import type { ClaudeStatus } from '@src/shared/claude-check'
import type { Environment } from '@src/shared/environment'
import { fakeApi } from '@tests/unit/api-module'
import { de } from '@src/shared/i18n/de'
import { announce } from '@src/renderer/src/composables/use-announcer'
import App from '@src/renderer/src/App.vue'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
// Die App lädt Suche und Tastenkürzel verzögert. Ohne diese Importe fiel ihre erste, kalte Übersetzung in den ersten
// Fall mit Mod+K und lief unter Last in die Frist von `vi.waitFor`; so zählt sie zum Import der Datei (infrastructure/24).
import '@src/renderer/src/components/search/AppSearch.vue'
import '@src/renderer/src/components/dialogs/KeyOverviewDialog.vue'

/** Die Umgebungsansicht ist groß und hat eigene Tests: Hier genügt, dass sie erscheint. */
const EnvironmentView = defineComponent({
  props: { environment: { type: Object, required: true } },
  setup: (props) => () => h('div', { class: 'environment-view' }, (props.environment as Environment).name)
})

// Ein Fenster, das stehen bliebe, hörte weiter auf die Tasten am Fenster, etwa Mod+K.
enableAutoUnmount(afterEach)
// Beim Wechsel zur Umgebung lädt die Titelzeile den Inbox-Zähler nach.
afterAll(() => vi.dynamicImportSettled())

const ok: ClaudeStatus = { state: 'ok' }
const checking: ClaudeStatus = { state: 'checking' }
const missing: ClaudeStatus = {
  state: 'failed',
  missing: 'Claude Code fehlt.',
  fix: { kind: 'install', command: 'irm https://x | iex' },
  details: ''
}
const folder: Environment = { name: 'Nordlicht', path: '/p/Nordlicht' }

/**
 * Stores immer über `pinia` des eigenen Mounts holen: Lädt eine asynchrone Komponente eines früheren Falls (die Suche)
 * erst nach dessen Ende fertig, setzt ihr Setup die aktive Pinia zurück auf die alte, und `useDialogsStore()` ohne
 * Argument sähe deren offene Suche (unter Last in der CI).
 */
async function mountApp(
  environment: Environment | null,
  status: ClaudeStatus,
  options: Partial<MountOptions<typeof App>> = {}
) {
  const mounted = mountWithApp(App, {
    stubs: { EnvironmentView, ProjectSetup: true },
    api: {
      app: { environment: () => Promise.resolve(environment), claudeStatus: () => Promise.resolve(status) },
      environments: { recent: () => Promise.resolve([]) },
      sessions: { overviews: () => Promise.resolve({}) }
    },
    ...options
  })
  await flushPromises()
  return mounted
}

describe('App', () => {
  it('zeigt die Umgebung, ohne auf die Prüfung von Claude Code zu warten (app-rahmen/32)', async () => {
    const { wrapper } = mountWithApp(App, {
      stubs: { EnvironmentView, ProjectSetup: true },
      api: {
        app: {
          environment: () => Promise.resolve(folder),
          claudeStatus: () => new Promise<ClaudeStatus>(() => undefined)
        }
      }
    })
    // Die Schrittliste bleibt sichtbar, bis das Fenster zugeordnet ist.
    expect(wrapper.get('.startup-checklist').text()).toContain(de.environment.app.opening)
    expect(wrapper.find('.background-status').exists()).toBe(false)
    await flushPromises()
    expect(wrapper.find('.startup-checklist').exists()).toBe(false)
    expect(wrapper.get('.environment-view').text()).toBe('Nordlicht')
  })

  it('zeigt die Startseite in einem Fenster ohne Umgebung', async () => {
    const { wrapper } = await mountApp(null, ok)
    expect(wrapper.findComponent(StartPage).exists()).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Startseite')
    expect(wrapper.find('.environment-view').exists()).toBe(false)
    expect(wrapper.find('.background-status').exists()).toBe(false)
  })

  it('sagt unten rechts, dass Claude Code geprüft wird, und verschwindet danach', async () => {
    const { wrapper, api } = await mountApp(null, checking)
    expect(wrapper.findComponent(StartPage).exists()).toBe(true)
    expect(wrapper.get('.background-status').text()).toBe(de.environment.background.claude)
    expect(wrapper.find('.background-status .spinner').exists()).toBe(true)
    api.emit('app.claudeStatusChanged', ok)
    await flushPromises()
    expect(wrapper.find('.background-status').exists()).toBe(false)
  })

  it('zeigt bei gescheiterter Prüfung die Warnung; sie öffnet die Fehlerbehebung, „Erneut prüfen“ nimmt beides weg', async () => {
    const { wrapper, api } = await mountApp(folder, missing, { attach: true })
    // Die Umgebung bleibt bedienbar.
    expect(wrapper.get('.environment-view').text()).toBe('Nordlicht')
    expect(wrapper.find('dialog.claude-troubleshoot').exists()).toBe(false)
    const warning = wrapper.get('.background-status button.claude-warning')
    expect(warning.text()).toBe(de.environment.background.claudeUnavailable)
    expect(wrapper.get('#live-region').text()).toBe(de.environment.background.claudeFailed)

    await warning.trigger('click')
    await vi.dynamicImportSettled()
    const dialog = wrapper.get('dialog.claude-troubleshoot')
    expect(dialog.get('h1').text()).toBe(de.sessionDialogs.startupHint.title)
    expect(dialog.get('p.missing').text()).toBe('Claude Code fehlt.')

    // Wie der Hauptprozess: erst „prüft“ an alle Fenster, dann das Ergebnis.
    let answer!: (status: ClaudeStatus) => void
    api.app.recheckClaude.mockImplementation(() => {
      api.emit('app.claudeStatusChanged', checking)
      return new Promise<ClaudeStatus>((resolve) => (answer = resolve))
    })
    await dialog.get('button.retry').trigger('click')
    await flushPromises()
    // Während der Prüfung bleibt der Dialog offen und sagt es; die Warnung weicht dem Ladeindikator.
    expect(wrapper.get('dialog.claude-troubleshoot button.retry').text()).toBe(de.sessionDialogs.startupHint.checking)
    expect(wrapper.get('dialog.claude-troubleshoot button.retry').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.background-status').text()).toBe(de.environment.background.claude)
    api.emit('app.claudeStatusChanged', ok)
    answer(ok)
    await flushPromises()
    expect(api.app.recheckClaude).toHaveBeenCalledOnce()
    expect(wrapper.get('#live-region').text()).toBe(de.environment.background.claudeReady)
    expect(wrapper.find('dialog.claude-troubleshoot').exists()).toBe(false)
    expect(wrapper.find('.background-status').exists()).toBe(false)
    wrapper.unmount()
  })

  it('Schließen lässt die Warnung stehen', async () => {
    const { wrapper } = await mountApp(null, missing, { attach: true })
    await wrapper.get('button.claude-warning').trigger('click')
    await vi.dynamicImportSettled()
    await wrapper.get('dialog.claude-troubleshoot .actions .button.quiet').trigger('click')
    expect(wrapper.find('dialog.claude-troubleshoot').exists()).toBe(false)
    expect(wrapper.find('button.claude-warning').exists()).toBe(true)
    wrapper.unmount()
  })

  it('eine schnellere Meldung des Hauptprozesses gilt vor der Antwort auf die Anfrage', async () => {
    let answer!: (status: ClaudeStatus) => void
    const { wrapper, api } = mountWithApp(App, {
      stubs: { EnvironmentView, ProjectSetup: true },
      api: {
        app: {
          environment: () => Promise.resolve(null),
          claudeStatus: () => new Promise<ClaudeStatus>((resolve) => (answer = resolve))
        }
      }
    })
    api.emit('app.claudeStatusChanged', ok)
    answer(checking)
    await flushPromises()
    expect(wrapper.find('.background-status').exists()).toBe(false)
  })

  it('hat in jeder Ansicht die Titelzeile; nur die Umgebung füllt sie mit ihren Teilen (app-rahmen/28)', async () => {
    let release!: (environment: Environment) => void
    const loading = mountWithApp(App, {
      stubs: { EnvironmentView, ProjectSetup: true },
      api: {
        app: {
          environment: () => new Promise<Environment>((resolve) => (release = resolve)),
          claudeStatus: () => Promise.resolve(ok)
        }
      }
    })
    const bar = () => loading.wrapper.get('.app-frame > header.title-bar')
    expect(loading.wrapper.find('.startup-checklist').exists()).toBe(true)
    expect(bar().find('.folder-switcher').exists()).toBe(false)
    await flushPromises()
    await vi.dynamicImportSettled()
    expect(bar().find('.remote-toggle').exists()).toBe(false)
    release(folder)
    await flushPromises()
    await vi.dynamicImportSettled()
    expect(bar().get('.folder-switcher .name').text()).toBe('Nordlicht')
    expect(bar().findAll('.remote-toggle')).toHaveLength(1)
    loading.wrapper.unmount()

    const start = await mountApp(null, ok)
    expect(start.wrapper.findComponent(StartPage).exists()).toBe(true)
    expect(start.wrapper.get('header.title-bar').find('.main').exists()).toBe(false)
    expect(start.wrapper.find('header.title-bar button[aria-haspopup="menu"]').exists()).toBe(true)
    // Remote Control gilt für den ganzen Rechner und geht darum auch ohne Projekt (remote-control/82).
    await vi.dynamicImportSettled()
    expect(start.wrapper.findAll('header.title-bar .remote-toggle')).toHaveLength(1)
  })

  it.each([
    ['auf der Startseite', null, false],
    ['in einer Umgebung', folder, true]
  ])(
    'zieht die Linie unter der Titelzeile %s an einer Stelle über die ganze Breite (app-rahmen/67)',
    async (_where, environment, fixed) => {
      const { wrapper } = await mountApp(environment, ok)
      const view = wrapper.get('.app-frame > .app-view')
      expect(view.classes()).toContain('lined')
      // Nur die Umgebung scrollt nie als Ganzes.
      expect(view.classes().includes('fixed')).toBe(fixed)
    }
  )

  it.each([
    ['auf der Startseite', null],
    ['in einer Umgebung', folder]
  ])(
    'Mod+K öffnet die Suche %s und nimmt die Taste dem Element (suche/02, Q20)',
    async (_where, environment) => {
      const { wrapper, api, pinia } = await mountApp(environment, ok, { attach: true })
      const modifier = api.host.id === 'darwin' ? { metaKey: true } : { ctrlKey: true }
      const event = new KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true, ...modifier })
      wrapper.get('header').element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
      expect(useDialogsStore(pinia).open).toEqual({ kind: 'app-search', tab: 'all' })
      // Die Suche lädt erst beim ersten Öffnen nach.
      // Ihr Bündel zieht seit suche/03 die Stores der Umgebung mit: Kalt geladen dauert das im Test länger.
      await vi.waitFor(() => expect(wrapper.find('dialog.app-search').exists()).toBe(true), 10_000)
    },
    15_000
  )

  it.each([
    ['auf der Startseite nur mit ihren Kürzeln', null, false],
    ['in einer Umgebung mit allen Bereichen', folder, true]
  ])(
    'zeigt die Übersicht der Tastenkürzel %s (hotkeys-anzeigen/03)',
    async (_where, environment, withGrid) => {
      const { wrapper, pinia } = await mountApp(environment, ok, { attach: true })
      expect(useDialogsStore(pinia).openKeyOverview()).toBe(true)
      await vi.waitFor(() => expect(wrapper.find('dialog.key-overview').exists()).toBe(true), 10_000)
      expect(wrapper.find('#key-area-general').exists()).toBe(true)
      expect(wrapper.find('#key-area-grid').exists()).toBe(withGrid)
      await wrapper.get('dialog.key-overview button.close').trigger('click')
      expect(useDialogsStore(pinia).open).toBeUndefined()
      expect(wrapper.find('dialog.key-overview').exists()).toBe(false)
    },
    15_000
  )

  const questionMark = (target: Element): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: '?', shiftKey: true, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }

  it.each([
    ['auf der Startseite', null],
    ['in einer Umgebung', folder]
  ])(
    '`?` öffnet die Übersicht %s, außerhalb von Eingaben (hotkeys-anzeigen/04)',
    async (_where, environment) => {
      const { wrapper, pinia } = await mountApp(environment, ok, { attach: true })
      const event = questionMark(wrapper.get('header').element)
      expect(event.defaultPrevented).toBe(true)
      expect(useDialogsStore(pinia).open).toEqual({ kind: 'key-overview' })
      // Der Dialog lädt nach; erst danach endet der Fall, sonst meldete er sich im nächsten an.
      await vi.waitFor(() => expect(wrapper.find('dialog.key-overview').exists()).toBe(true), 10_000)
    },
    15_000
  )

  it('`?` öffnet nichts in einem Eingabefeld (dort bleibt es ein Zeichen) und nicht über der Suche', async () => {
    const { wrapper, pinia } = await mountApp(null, ok, { attach: true })
    const field = document.body.appendChild(document.createElement('input'))
    expect(questionMark(field).defaultPrevented).toBe(false)
    field.remove()
    expect(useDialogsStore(pinia).open).toBeUndefined()
    expect(useDialogsStore(pinia).openAppSearch()).toBe(true)
    const event = questionMark(wrapper.get('header').element)
    expect(event.defaultPrevented).toBe(false)
    expect(useDialogsStore(pinia).open).toEqual({ kind: 'app-search', tab: 'all' })
    await vi.waitFor(() => expect(wrapper.find('dialog.app-search').exists()).toBe(true), 10_000)
  }, 15_000)

  it.each([
    ['auf der Startseite', null],
    ['in einer Umgebung', folder]
  ])(
    '„Hilfe → Tastenkürzel“ und sein Kürzel schalten die Übersicht %s um',
    async (_where, environment) => {
      const { wrapper, api, pinia } = await mountApp(environment, ok, { attach: true })
      api.emit('app.commandRequested', 'key-overview')
      expect(useDialogsStore(pinia).open).toEqual({ kind: 'key-overview' })
      await vi.waitFor(() => expect(wrapper.find('dialog.key-overview').exists()).toBe(true), 10_000)
      api.emit('app.commandRequested', 'key-overview')
      expect(useDialogsStore(pinia).open).toBeUndefined()
      await vi.waitFor(() => expect(wrapper.find('dialog.key-overview').exists()).toBe(false))
    },
    15_000
  )

  it('das Kürzel öffnet die Übersicht nicht über einem anderen Dialog', async () => {
    const { wrapper, api, pinia } = await mountApp(null, ok, { attach: true })
    expect(useDialogsStore(pinia).openAppSearch()).toBe(true)
    api.emit('app.commandRequested', 'key-overview')
    expect(useDialogsStore(pinia).open).toEqual({ kind: 'app-search', tab: 'all' })
    await vi.waitFor(() => expect(wrapper.find('dialog.app-search').exists()).toBe(true), 10_000)
  }, 15_000)

  it('hört auf Hinweise des Hauptprozesses von Anfang an', async () => {
    const { api } = await mountApp(null, ok)
    expect(api.app.onNotice).toHaveBeenCalledTimes(1)
  })

  it('gibt beim Abbau die Zuhörer für Hinweise und die Rückfrage beim Beenden frei (architecture/100)', async () => {
    const { wrapper } = await mountApp(null, ok)
    expect(fakeApi().listeners('app.notice')).toBe(1)
    expect(fakeApi().listeners('app.quitQuestion')).toBe(1)
    wrapper.unmount()
    expect(fakeApi().listeners('app.notice')).toBe(0)
    expect(fakeApi().listeners('app.quitQuestion')).toBe(0)
  })

  it('meldet die Rückfrage beim Beenden als gezeigt und gibt die Wahl zu den Sandboxes weiter (sandbox-projekt/09)', async () => {
    const { wrapper, api } = await mountApp(null, ok, { attach: true })
    const box = { id: 'abc234', name: 'Sandbox · A', changes: 1, worktrees: 0, sessions: 0, terminals: 0, stays: false }
    const texts = { message: 'Minimap beenden?', keep: 'Beenden', cancel: 'Abbrechen' }
    api.emit('app.quitQuestion', { requestId: 7, ...texts, sandboxes: [box] })
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(api.app.quitQuestionShown).toHaveBeenCalledExactlyOnceWith({ requestId: 7 })
    await wrapper.get('dialog.quit-question button.keep').trigger('click')
    const sandboxes = [{ id: 'abc234', choice: 'remove' }]
    expect(api.app.answerQuit).toHaveBeenCalledExactlyOnceWith({ requestId: 7, choice: 'keep', sandboxes })
    expect(wrapper.find('dialog.quit-question').exists()).toBe(false)
  })

  it('zeigt, was beim Beenden noch umzieht, auch in einem Fenster, das erst dann entsteht (sandbox-projekt/09)', async () => {
    const { wrapper, api } = await mountApp(null, ok, {
      attach: true,
      api: { sandbox: { moving: async () => ['Sandbox · A', 'Sandbox · B'], stopMoving: async () => {} } }
    })
    await vi.dynamicImportSettled()
    await flushPromises()
    const dialog = wrapper.get('dialog.sandbox-moving')
    expect(dialog.findAll('li').map((one) => one.text())).toEqual([
      'Sandbox · AWird verschoben …',
      'Sandbox · BWird verschoben …'
    ])
    expect(dialog.get('[role="status"]').element.tagName).toBe('DIV')
    const cancel = dialog.get('button')
    await cancel.trigger('click')
    expect(api.sandbox.stopMoving).toHaveBeenCalledOnce()
    expect(cancel.attributes('disabled')).toBeDefined()
    await dialog.trigger('cancel')
    expect(wrapper.find('dialog.sandbox-moving').exists()).toBe(true)
    api.emit('sandbox.movingChanged', ['Sandbox · B'])
    await flushPromises()
    expect(wrapper.findAll('dialog.sandbox-moving li')).toHaveLength(1)
    api.emit('sandbox.movingChanged', [])
    await flushPromises()
    expect(wrapper.find('dialog.sandbox-moving').exists()).toBe(false)
  })

  it('zeigt im festen Live-Bereich, was angesagt wird', async () => {
    const { wrapper } = await mountApp(null, ok)
    const live = wrapper.get('#live-region')
    expect(live.attributes('role')).toBe('status')
    expect(live.classes()).toContain('visually-hidden')
    announce('Session bereit')
    await flushPromises()
    expect(live.text()).toBe('Session bereit')
  })

  it('zeigt auf Englisch die englische Startseite', async () => {
    const { wrapper } = await mountApp(null, ok, { language: 'en' })
    expect(wrapper.get('h1').text()).toBe('Home')
    expect(wrapper.get('.intro').text()).toBe(
      'Minimap shows all Claude Code sessions in a folder. Open a folder to begin.'
    )
  })
})
