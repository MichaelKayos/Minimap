import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { SetupPlan, SetupStatus } from '@src/shared/setup/model'
import ProjectSetup from '@src/renderer/src/components/setup/ProjectSetup.vue'
// Das echte Modul vor dem Test laden. Vue rendert den Dialog weiterhin erst beim Öffnen.
import '@src/renderer/src/components/setup/SetupDialog.vue'

const status = (over: Partial<SetupStatus> = {}): SetupStatus => ({
  configured: false,
  hintDismissed: false,
  offered: true,
  ...over
})
const plan: SetupPlan = { kind: 'ready', root: '.scratch', rootLocked: false, agentFile: 'AGENTS.md', items: [] }

// Auch mit vorgeladenem Modul löst Vue den dynamischen Import erst beim Öffnen auf.
async function settle() {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

async function mountSetup(initial: SetupStatus | Promise<SetupStatus>, language: 'de' | 'en' = 'de') {
  const mounted = mountWithApp(ProjectSetup, {
    props: { environmentName: 'Ostlicht' },
    attach: true,
    language,
    api: { setup: { status: () => Promise.resolve(initial), plan: () => Promise.resolve(plan) } }
  })
  await settle()
  return mounted
}

const dialogOpen = (wrapper: Awaited<ReturnType<typeof mountSetup>>['wrapper']) =>
  wrapper.find('dialog.setup-dialog').exists()

describe('ProjectSetup: Hinweis in der Kopfzeile', () => {
  it('zeigt den Hinweis mit Knopf und Ausblenden, solange der Ordner nicht eingerichtet ist', async () => {
    const { wrapper } = await mountSetup(status())
    expect(wrapper.get('.setup-hint-text').text()).toBe('Dieser Ordner ist nicht für Agenten eingerichtet.')
    expect(wrapper.get('.setup-hint-action').text()).toBe('Projekt einrichten …')
    expect(wrapper.get('.setup-hint-dismiss').attributes('aria-label')).toBe('Hinweis für diesen Ordner ausblenden')
    // Ein Angebot, keine Nachricht: nicht im Live-Bereich.
    expect(wrapper.find('[role="status"], [role="alert"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt ihn nicht, wenn der Ordner eingerichtet oder der Hinweis ausgeblendet ist, und nicht ohne Antwort', async () => {
    for (const hidden of [status({ configured: true }), status({ hintDismissed: true })]) {
      const { wrapper } = await mountSetup(hidden)
      expect(wrapper.find('.setup-hint').exists()).toBe(false)
      wrapper.unmount()
    }
    const pending = mountWithApp(ProjectSetup, {
      props: { environmentName: 'Ostlicht' },
      api: { setup: { status: () => new Promise<SetupStatus>(() => undefined) } }
    })
    await settle()
    expect(pending.wrapper.find('.setup-hint').exists()).toBe(false)
  })

  it('ohne Antwort des Hauptprozesses bleibt es still', async () => {
    const mounted = mountWithApp(ProjectSetup, {
      props: { environmentName: 'Ostlicht' },
      api: { setup: { status: () => Promise.reject(new Error('x')) } }
    })
    await settle()
    expect(mounted.wrapper.find('.setup-hint').exists()).toBe(false)
    expect(mounted.api.setup.markOffered).not.toHaveBeenCalled()
  })

  it('öffnet den Dialog mit dem Knopf und schließt ihn wieder', async () => {
    const { wrapper } = await mountSetup(status())
    expect(dialogOpen(wrapper)).toBe(false)
    await wrapper.get('.setup-hint-action').trigger('click')
    await settle()
    expect(dialogOpen(wrapper)).toBe(true)
    expect(wrapper.get('dialog h1').text()).toBe('Projekt einrichten')
    wrapper.getComponent({ name: 'SetupDialog' }).vm.$emit('close')
    await settle()
    expect(dialogOpen(wrapper)).toBe(false)
    wrapper.unmount()
  })

  it('blendet den Hinweis sofort aus und meldet es dem Hauptprozess', async () => {
    const { wrapper, api } = await mountSetup(status())
    await wrapper.get('.setup-hint-dismiss').trigger('click')
    expect(wrapper.find('.setup-hint').exists()).toBe(false)
    expect(api.setup.dismissHint).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('folgt dem Stand, den der Hauptprozess meldet', async () => {
    const { wrapper, api } = await mountSetup(status())
    api.emit('setup.statusChanged', status({ configured: true }))
    await settle()
    expect(wrapper.find('.setup-hint').exists()).toBe(false)
    api.emit('setup.statusChanged', status({ hintDismissed: false }))
    await settle()
    expect(wrapper.find('.setup-hint').exists()).toBe(true)
    wrapper.unmount()
  })

  it('öffnet den Dialog auf Anfrage des Menüs, auch ohne Hinweis', async () => {
    const { wrapper, api } = await mountSetup(status({ hintDismissed: true }))
    api.emit('app.commandRequested', 'project-setup')
    await settle()
    expect(dialogOpen(wrapper)).toBe(true)
    wrapper.unmount()
  })

  it('meldet sich beim Entfernen von den Ereignissen ab', async () => {
    const { wrapper, api } = await mountSetup(status())
    expect(api.listeners('app.commandRequested')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('app.commandRequested')).toBe(0)
    expect(api.listeners('setup.statusChanged')).toBe(0)
  })

  it('zeigt auf Englisch den englischen Hinweis', async () => {
    const { wrapper } = await mountSetup(status(), 'en')
    expect(wrapper.get('.setup-hint-text').text()).toBe('This folder is not set up for agents.')
    expect(wrapper.get('.setup-hint-action').text()).toBe('Set Up Project …')
    wrapper.unmount()
  })
})

describe('ProjectSetup: Angebot von selbst', () => {
  it('öffnet den Dialog beim ersten Öffnen eines nicht eingerichteten Ordners einmal und merkt es', async () => {
    const { wrapper, api } = await mountSetup(status({ offered: false }))
    expect(dialogOpen(wrapper)).toBe(true)
    expect(api.setup.markOffered).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('bietet nichts an, wenn es schon angeboten, eingerichtet oder ausgeblendet ist', async () => {
    for (const quiet of [
      status({ offered: true }),
      status({ offered: false, configured: true }),
      status({ offered: false, hintDismissed: true })
    ]) {
      const { wrapper, api } = await mountSetup(quiet)
      expect(dialogOpen(wrapper)).toBe(false)
      expect(api.setup.markOffered).not.toHaveBeenCalled()
      wrapper.unmount()
    }
  })

  it('geht nicht noch einmal auf, wenn der Nutzer ihn geschlossen hat und sich der Stand meldet', async () => {
    const { wrapper, api } = await mountSetup(status({ offered: false }))
    wrapper.getComponent({ name: 'SetupDialog' }).vm.$emit('close')
    await settle()
    api.emit('setup.statusChanged', status({ offered: true }))
    await settle()
    expect(dialogOpen(wrapper)).toBe(false)
    expect(api.setup.markOffered).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
