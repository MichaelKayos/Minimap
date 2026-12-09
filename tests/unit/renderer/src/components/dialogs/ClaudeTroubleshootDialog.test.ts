import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '../../../../mount'
import type { ClaudeProblem } from '../../../../../../src/shared/claude-check'
import ClaudeTroubleshootDialog from '../../../../../../src/renderer/src/components/dialogs/ClaudeTroubleshootDialog.vue'

const install: ClaudeProblem = {
  missing: 'Claude Code ist nicht installiert.',
  fix: { kind: 'install', command: 'irm https://claude.ai/install.ps1 | iex' },
  details: ''
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ClaudeTroubleshootDialog (app-rahmen/32)', () => {
  it('sagt, was fehlt, und wo der Befehl hingehört: unter Windows PowerShell (U18)', () => {
    const { wrapper } = mountWithApp(ClaudeTroubleshootDialog, {
      attach: true,
      props: { problem: install, checking: false }
    })
    expect(wrapper.get('dialog').attributes('open')).toBeDefined()
    expect(wrapper.get('h1').text()).toBe('Claude Code ist nicht bereit')
    expect(wrapper.text()).toContain('Projekte, Explorer und Dateien gehen weiter.')
    expect(wrapper.text()).toContain('Claude Code ist nicht installiert.')
    expect(wrapper.text()).toContain('Installieren mit diesem Befehl in PowerShell:')
    expect(wrapper.get('pre.command').text()).toBe(install.fix.command)
    expect(wrapper.get('a').attributes('href')).toBe('https://code.claude.com/docs/en/setup')
    expect(wrapper.find('.details').exists()).toBe(false)
  })

  it('öffnet die Installationshilfe im Browser des Systems, beim Klick auf den Link (app-rahmen/33)', async () => {
    const { wrapper, api } = mountWithApp(ClaudeTroubleshootDialog, {
      attach: true,
      props: { problem: install, checking: false }
    })
    await wrapper.get('a').trigger('click')
    expect(api.app.openExternal).toHaveBeenCalledWith({ url: 'https://code.claude.com/docs/en/setup' })
  })

  it('zum Aktualisieren im Terminal, ohne Hilfe-Link, mit der Meldung', () => {
    const update: ClaudeProblem = {
      missing: 'Zu alt.',
      fix: { kind: 'update', command: 'claude update' },
      details: 'Version 1.0'
    }
    const { wrapper } = mountWithApp(ClaudeTroubleshootDialog, {
      attach: true,
      props: { problem: update, checking: false },
      api: { host: { id: 'darwin' } }
    })
    expect(wrapper.text()).toContain('Aktualisieren mit diesem Befehl im Terminal:')
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.get('pre.details').text()).toBe('Version 1.0')
  })

  it('kopiert den Befehl und sagt zwei Sekunden lang „Kopiert“', async () => {
    vi.useFakeTimers()
    const { wrapper, api } = mountWithApp(ClaudeTroubleshootDialog, {
      attach: true,
      props: { problem: install, checking: false }
    })
    api.clipboard.writeText.mockResolvedValue({ ok: true })
    const copy = wrapper.get('button.copy')
    await copy.trigger('click')
    await vi.advanceTimersByTimeAsync(0)
    expect(api.clipboard.writeText).toHaveBeenCalledWith(install.fix.command)
    expect(copy.text()).toBe('Kopiert')
    vi.advanceTimersByTime(2000)
    await wrapper.vm.$nextTick()
    expect(copy.text()).toBe('Kopieren')
  })

  it('sagt nicht „Kopiert“, wenn nichts kopiert wurde (technik/98)', async () => {
    const { wrapper, api } = mountWithApp(ClaudeTroubleshootDialog, {
      attach: true,
      props: { problem: install, checking: false }
    })
    api.clipboard.writeText.mockResolvedValue({ ok: false })
    const copy = wrapper.get('button.copy')
    await copy.trigger('click')
    await flushPromises()
    expect(copy.text()).toBe('Kopieren')
  })

  it('prüft erneut; während der Prüfung ist der Knopf aus', async () => {
    const { wrapper } = mountWithApp(ClaudeTroubleshootDialog, {
      attach: true,
      props: { problem: install, checking: false }
    })
    await wrapper.get('button.retry').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    await wrapper.get('button.close').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    await wrapper.setProps({ checking: true })
    expect(wrapper.get('button.retry').text()).toBe('Wird geprüft …')
    expect(wrapper.get('button.retry').attributes('disabled')).toBeDefined()
  })
})
