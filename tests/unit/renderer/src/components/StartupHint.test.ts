import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../mount'
import type { ClaudeProblem } from '../../../../../src/shared/claude-check'
import StartupHint from '../../../../../src/renderer/src/components/StartupHint.vue'

const install: ClaudeProblem = {
  missing: 'Claude Code ist nicht installiert.',
  fix: { kind: 'install', command: 'irm https://claude.ai/install.ps1 | iex' },
  details: ''
}

afterEach(() => {
  vi.useRealTimers()
})

describe('StartupHint', () => {
  it('sagt, was fehlt, und wo der Befehl hingehört: unter Windows PowerShell (U18)', () => {
    const { wrapper } = mountWithApp(StartupHint, { props: { problem: install, checking: false } })
    expect(wrapper.get('h1').text()).toBe('Minimap kann noch nicht starten')
    expect(wrapper.text()).toContain('Claude Code ist nicht installiert.')
    expect(wrapper.text()).toContain('Installieren mit diesem Befehl in PowerShell:')
    expect(wrapper.get('pre.command').text()).toBe(install.fix.command)
    expect(wrapper.get('a').attributes('href')).toBe('https://code.claude.com/docs/en/setup')
    expect(wrapper.find('.details').exists()).toBe(false)
  })

  it('zum Aktualisieren im Terminal, ohne Hilfe-Link, mit der Meldung', () => {
    const update: ClaudeProblem = { missing: 'Zu alt.', fix: { kind: 'update', command: 'claude update' }, details: 'Version 1.0' }
    const { wrapper } = mountWithApp(StartupHint, { props: { problem: update, checking: false }, api: { host: { id: 'darwin' } } })
    expect(wrapper.text()).toContain('Aktualisieren mit diesem Befehl im Terminal:')
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.get('pre.details').text()).toBe('Version 1.0')
  })

  it('kopiert den Befehl und sagt zwei Sekunden lang „Kopiert“', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = mountWithApp(StartupHint, { props: { problem: install, checking: false } })
    const copy = wrapper.get('button.copy')
    await copy.trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith(install.fix.command)
    expect(copy.text()).toBe('Kopiert')
    vi.advanceTimersByTime(2000)
    await wrapper.vm.$nextTick()
    expect(copy.text()).toBe('Kopieren')
  })

  it('prüft erneut; während der Prüfung ist der Knopf aus', async () => {
    const { wrapper } = mountWithApp(StartupHint, { props: { problem: install, checking: false } })
    await wrapper.get('button.primary').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    await wrapper.setProps({ checking: true })
    expect(wrapper.get('button.primary').text()).toBe('Wird geprüft …')
    expect(wrapper.get('button.primary').attributes('disabled')).toBeDefined()
  })
})
