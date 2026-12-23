import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { messagesFor } from '@src/shared/i18n'
import { targets, type ProviderPreferences } from '@src/shared/provider-settings'
import SettingsProviderChecks from '@src/renderer/src/components/settings/SettingsProviderChecks.vue'
import { reportError } from '@src/renderer/src/errors/report-error'
import { useStartupStore } from '@src/renderer/src/stores/startup'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const stored: ProviderPreferences = {
  primary: targets.background,
  folder: null,
  last: null,
  policy: null,
  file: null,
  remember: false,
  direct: true,
  disabled: []
}

let unmount: (() => void) | undefined
afterEach(() => {
  unmount?.()
  unmount = undefined
  vi.mocked(reportError).mockClear()
})

async function setup(language: 'de' | 'en' = 'de', load = async () => ({ value: stored })) {
  const mounted = mountWithApp(SettingsProviderChecks, {
    attach: true,
    language,
    api: { providers: { preferences: vi.fn(load), targets: async () => Object.values(targets) } }
  })
  unmount = () => mounted.wrapper.unmount()
  await flushPromises()
  return mounted
}

describe('Anbieter › Verbindungen und Diagnose (app-rahmen/86, Entscheidungen 8 und 9)', () => {
  it('zeigt CLI-Status, Installation, Chat-Verbindungen und Diagnose, ohne beim Öffnen zu prüfen', async () => {
    const { wrapper, api } = await setup()
    expect(wrapper.get('.settings-checks').attributes('data-setting')).toBe('cli')
    expect(wrapper.findAll('summary').map((summary) => summary.text())).toEqual([
      'CLI-Status',
      'Installation in deiner Shell',
      'Codex · Chat',
      'Claude Code · Chat',
      'Lokale Diagnose'
    ])
    // Das Programm wählt Anbieter › Aufruf für jeden Anbieter; hier steht es nicht ein zweites Mal (cli-aufrufe/10).
    expect(wrapper.text()).not.toContain('Automatisch suchen')
    expect(wrapper.text()).not.toContain('Pfad prüfen')
    expect(wrapper.text()).not.toContain('Programm für neue Codex-Terminals')
    expect(api.native.connection).not.toHaveBeenCalled()
    expect(api.providers.savePreferences).not.toHaveBeenCalled()
  })

  it.each(['de', 'en'] as const)(
    'ohne erklärende Sätze (%s): nur Beschriftungen, Zustände und Aktionen',
    async (language) => {
      const { wrapper } = await setup(language)
      // Fehlt eine CLI oder die Anmeldung, steht nur das Zustandswort da, kein Satz dazu.
      useStartupStore().providersStatus = {
        state: 'ok',
        providers: [
          { id: 'claude', state: 'unavailable' },
          { id: 'gemini', state: 'signed-out' }
        ],
        anyReady: false
      }
      await flushPromises()
      const messages = messagesFor(language)
      const words = messages.providerSettings
      const states = messages.sessionDialogs.newSession.providerStates
      expect(wrapper.get('[data-provider="claude"] .cli-state').text()).toBe(states.unavailable)
      expect(wrapper.get('[data-provider="gemini"] .cli-state').text()).toBe(states['signed-out'])
      for (const hints of Object.values(messages.sessionDialogs.newSession.providerHints))
        for (const hint of Object.values(hints)) expect(wrapper.text()).not.toContain(hint)
      for (const details of wrapper.findAll('details')) details.element.open = true
      await wrapper.get('button.inspect').trigger('click')
      await flushPromises()
      await wrapper.get('button.preview').trigger('click')
      expect(wrapper.find('small').exists()).toBe(false)
      expect(wrapper.find('p:not([role])').exists()).toBe(false)
      expect(wrapper.text()).not.toContain(words.terminalLogin)
      expect(wrapper.text()).toContain(words.codexLogin)
    }
  )

  it('scheitert das Laden, stehen die Prüfungen trotzdem da, und der Fehler geht ins Protokoll', async () => {
    const failure = new Error('weg')
    const { wrapper } = await setup('de', () => Promise.reject(failure))
    expect(wrapper.find('button.inspect').exists()).toBe(true)
    expect(wrapper.find('[data-setting="cli"]').exists()).toBe(true)
    expect(reportError).toHaveBeenCalledWith('Vorgaben der Anbieter laden', expect.anything())
  })
})
