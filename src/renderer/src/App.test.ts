import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { mountWithApp, type MountOptions } from '../../../tests/unit/mount'
import type { ClaudeCheckResult } from '../../shared/claude-check'
import type { Environment } from '../../shared/environment'
import { de } from '../../shared/i18n/de'
import { announce } from './announcer'
import App from './App.vue'
import StartPage from './components/StartPage.vue'

/** Die Umgebungsansicht ist groß und hat eigene Tests: Hier genügt, dass sie erscheint. */
const EnvironmentView = defineComponent({
  props: { environment: { type: Object, required: true } },
  setup: (props) => () => h('div', { class: 'environment-view' }, (props.environment as Environment).name)
})

const ok: ClaudeCheckResult = { ok: true }
const missing: ClaudeCheckResult = { ok: false, missing: 'Claude Code fehlt.', fix: { kind: 'install', command: 'irm https://x | iex' }, details: '' }
const folder: Environment = { name: 'Nordlicht', path: '/p/Nordlicht' }

async function mountApp(environment: Environment | null, check: ClaudeCheckResult | (() => Promise<ClaudeCheckResult>), options: Partial<MountOptions<typeof App>> = {}) {
  const mounted = mountWithApp(App, {
    stubs: { EnvironmentView, ProjectSetup: true },
    api: {
      app: { environment: () => Promise.resolve(environment), checkClaude: typeof check === 'function' ? check : () => Promise.resolve(check) },
      environments: { recent: () => Promise.resolve([]) },
      sessions: { overviews: () => Promise.resolve({}) }
    },
    ...options
  })
  await flushPromises()
  return mounted
}

describe('App', () => {
  it('sagt zuerst, dass die Umgebung geöffnet wird, dann, dass claude geprüft wird', async () => {
    let release!: (result: ClaudeCheckResult) => void
    const { wrapper } = mountWithApp(App, {
      stubs: { EnvironmentView, ProjectSetup: true },
      api: {
        app: { environment: () => Promise.resolve(folder), checkClaude: () => new Promise<ClaudeCheckResult>((resolve) => (release = resolve)) }
      }
    })
    expect(wrapper.get('.checking').text()).toContain(de.environment.app.opening)
    await flushPromises()
    expect(wrapper.get('.checking').text()).toContain(de.environment.app.checking)
    expect(wrapper.find('.environment-view').exists()).toBe(false)
    release(ok)
    await flushPromises()
    expect(wrapper.find('.checking').exists()).toBe(false)
    expect(wrapper.get('.environment-view').text()).toBe('Nordlicht')
  })

  it('zeigt die Startseite in einem Fenster ohne Umgebung', async () => {
    const { wrapper } = await mountApp(null, ok)
    expect(wrapper.findComponent(StartPage).exists()).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Startseite')
    expect(wrapper.find('.environment-view').exists()).toBe(false)
  })

  it('zeigt den Hinweis statt der App, wenn claude fehlt, und prüft auf Wunsch erneut', async () => {
    let calls = 0
    const { wrapper } = await mountApp(folder, () => Promise.resolve(++calls === 1 ? missing : ok))
    expect(wrapper.get('main.hint p').text()).toBe('Claude Code fehlt.')
    expect(wrapper.find('.environment-view').exists()).toBe(false)
    expect(wrapper.findComponent(StartPage).exists()).toBe(false)

    await wrapper.findAll('button').find((b) => b.text().includes(de.sessionDialogs.startupHint.retry))!.trigger('click')
    await flushPromises()
    expect(calls).toBe(2)
    expect(wrapper.get('.environment-view').text()).toBe('Nordlicht')
  })

  it('hat in jeder Ansicht die Titelzeile; nur die Umgebung füllt sie mit ihren Teilen (app-rahmen/28)', async () => {
    let release!: (result: ClaudeCheckResult) => void
    const loading = mountWithApp(App, {
      stubs: { EnvironmentView, ProjectSetup: true },
      api: { app: { environment: () => Promise.resolve(folder), checkClaude: () => new Promise<ClaudeCheckResult>((resolve) => (release = resolve)) } }
    })
    const bar = () => loading.wrapper.get('.app-frame > header.title-bar')
    expect(loading.wrapper.find('.checking').exists()).toBe(true)
    expect(bar().find('.folder-switcher').exists()).toBe(false)
    await flushPromises()
    expect(bar().find('.folder-switcher').exists()).toBe(false)
    release(ok)
    await flushPromises()
    expect(bar().get('.folder-switcher .name').text()).toBe('Nordlicht')
    loading.wrapper.unmount()

    const hint = await mountApp(folder, missing)
    expect(hint.wrapper.find('main.hint').exists()).toBe(true)
    expect(hint.wrapper.get('header.title-bar').find('.folder-switcher').exists()).toBe(false)
    hint.wrapper.unmount()

    const start = await mountApp(null, ok)
    expect(start.wrapper.findComponent(StartPage).exists()).toBe(true)
    expect(start.wrapper.get('header.title-bar').find('.main').exists()).toBe(false)
    expect(start.wrapper.find('header.title-bar button[aria-haspopup="menu"]').exists()).toBe(true)
  })

  it('hört auf Hinweise des Hauptprozesses von Anfang an', async () => {
    const { api } = await mountApp(null, ok)
    expect(api.app.onNotice).toHaveBeenCalledTimes(1)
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
    expect(wrapper.get('.intro').text()).toBe('Minimap shows all Claude Code sessions in a folder. Open a folder to begin.')
  })
})
