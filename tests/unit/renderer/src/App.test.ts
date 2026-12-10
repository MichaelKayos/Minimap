import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { mountWithApp, type MountOptions } from '../../mount'
import type { ClaudeStatus } from '@src/shared/claude-check'
import type { Environment } from '@src/shared/environment'
import { fakeApi } from '@tests/unit/api-module'
import { de } from '@src/shared/i18n/de'
import { announce } from '@src/renderer/src/composables/use-announcer'
import App from '@src/renderer/src/App.vue'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'

/** Die Umgebungsansicht ist groß und hat eigene Tests: Hier genügt, dass sie erscheint. */
const EnvironmentView = defineComponent({
  props: { environment: { type: Object, required: true } },
  setup: (props) => () => h('div', { class: 'environment-view' }, (props.environment as Environment).name)
})

const ok: ClaudeStatus = { state: 'ok' }
const checking: ClaudeStatus = { state: 'checking' }
const missing: ClaudeStatus = {
  state: 'failed',
  missing: 'Claude Code fehlt.',
  fix: { kind: 'install', command: 'irm https://x | iex' },
  details: ''
}
const folder: Environment = { name: 'Nordlicht', path: '/p/Nordlicht' }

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
    // Davor nur der ruhige Ladeindikator.
    expect(wrapper.get('.checking').text()).toContain(de.environment.app.opening)
    expect(wrapper.find('.background-status').exists()).toBe(false)
    await flushPromises()
    expect(wrapper.find('.checking').exists()).toBe(false)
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
      api: { app: { environment: () => new Promise<Environment>((resolve) => (release = resolve)) } }
    })
    const bar = () => loading.wrapper.get('.app-frame > header.title-bar')
    expect(loading.wrapper.find('.checking').exists()).toBe(true)
    expect(bar().find('.folder-switcher').exists()).toBe(false)
    release(folder)
    await flushPromises()
    expect(bar().get('.folder-switcher .name').text()).toBe('Nordlicht')
    loading.wrapper.unmount()

    const start = await mountApp(null, ok)
    expect(start.wrapper.findComponent(StartPage).exists()).toBe(true)
    expect(start.wrapper.get('header.title-bar').find('.main').exists()).toBe(false)
    expect(start.wrapper.find('header.title-bar button[aria-haspopup="menu"]').exists()).toBe(true)
  })

  it('hört auf Hinweise des Hauptprozesses von Anfang an', async () => {
    const { api } = await mountApp(null, ok)
    expect(api.app.onNotice).toHaveBeenCalledTimes(1)
  })

  it('gibt beim Abbau die Zuhörer für Hinweise und die Rückfrage beim Beenden frei (technik/179)', async () => {
    const { wrapper } = await mountApp(null, ok)
    expect(fakeApi().listeners('app.notice')).toBe(1)
    expect(fakeApi().listeners('app.quitQuestion')).toBe(1)
    wrapper.unmount()
    expect(fakeApi().listeners('app.notice')).toBe(0)
    expect(fakeApi().listeners('app.quitQuestion')).toBe(0)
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
