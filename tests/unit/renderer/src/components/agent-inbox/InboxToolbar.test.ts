// Kopfzeile der Inbox (app-rahmen/88, Plan Entscheidungen 12 und 13): Pausieren und Notstopp als Aktionen, „Pausiert“
// als Wort, „Projekt einrichten“ und „Migration prüfen“ im Menü der Kopfzeile, unbestätigte Stopps darunter.
import { createPinia } from 'pinia'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultDeliverySettings, type DeliverySnapshot } from '@src/shared/agent-inbox/delivery'
import InboxToolbar from '@src/renderer/src/components/agent-inbox/InboxToolbar.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { mountWithApp } from '@tests/unit/mount'
import type { Language } from '@src/shared/i18n'

const base: DeliverySnapshot = {
  revision: 1,
  deliveries: [],
  settings: defaultDeliverySettings,
  pausedThreads: [],
  authStatus: 'signed-in',
  journalAvailable: true
}
let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

type ShowOptions = { snapshot?: Partial<DeliverySnapshot>; ready?: boolean; action?: string; language?: Language }

/** `unloaded`: Die Zustellungen sind noch nicht geladen, es gelten nur die Platzhalter des Stores. */
function show(options: ShowOptions & { unloaded?: boolean } = {}) {
  const pinia = createPinia()
  if (!options.unloaded) useInboxDelivery(pinia).snapshot = { ...base, ...options.snapshot }
  const result = mountWithApp(InboxToolbar, {
    pinia,
    attach: true,
    language: options.language ?? 'de',
    props: { ready: options.ready ?? true, current: 'messages', action: options.action },
    api: {
      inbox: {
        configureDelivery: vi.fn().mockResolvedValue({ ok: true }),
        manageChain: vi.fn().mockResolvedValue({ ok: true }),
        migrate: vi.fn().mockResolvedValue({ reason: 'unavailable' })
      },
      inboxAccess: { setup: vi.fn().mockResolvedValue({ reason: 'unavailable' }) }
    }
  })
  mounted = result.wrapper
  const button = (label: string) => result.wrapper.findAll('button').find((item) => item.text() === label)
  return { ...result, button }
}

describe('Pausieren in der Kopfzeile', () => {
  it('Pausieren schreibt die Einstellungen mit umgekehrter Pause und lässt die Grenzen, wie sie sind', async () => {
    const { wrapper, api, button } = show()
    expect(wrapper.find('[data-inbox-state]').exists()).toBe(false)
    await button('Pausieren')!.trigger('click')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenCalledExactlyOnceWith({
      settings: { ...defaultDeliverySettings, paused: true }
    })
  })

  it('pausiert steht „Pausiert“ als Wort neben dem Titel, und Pausieren wird zu Fortsetzen', async () => {
    const { wrapper, api, button } = show({ snapshot: { settings: { ...defaultDeliverySettings, paused: true } } })
    expect(wrapper.get('[data-inbox-state]').text()).toBe('Pausiert')
    expect(button('Pausieren')).toBeUndefined()
    await button('Fortsetzen')!.trigger('click')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenCalledExactlyOnceWith({
      settings: { ...defaultDeliverySettings, paused: false }
    })
  })

  it('englisch heißt das Wort „Paused“ und die Aktion „Resume“', () => {
    const { wrapper, button } = show({
      language: 'en',
      snapshot: { settings: { ...defaultDeliverySettings, paused: true } }
    })
    expect(wrapper.get('[data-inbox-state]').text()).toBe('Paused')
    expect(button('Resume')).toBeDefined()
    expect(button('Emergency stop …')).toBeDefined()
  })

  it('scheitert der Befehl, steht „Aktion fehlgeschlagen“', async () => {
    const { wrapper, api, button } = show()
    vi.mocked(api.inbox.configureDelivery).mockResolvedValueOnce({ reason: 'unavailable' })
    await button('Pausieren')!.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toBe('Aktion fehlgeschlagen')
  })
})

describe('Notstopp in der Kopfzeile', () => {
  it('fragt erst nach und wirkt nur nach Bestätigung', async () => {
    const { api, pinia, button } = show()
    const confirm = vi.spyOn(useDialogsStore(pinia), 'confirm').mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const stop = button('Notstopp …')!
    await stop.trigger('click')
    await flushPromises()
    expect(api.inbox.manageChain).not.toHaveBeenCalled()
    await stop.trigger('click')
    await flushPromises()
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(confirm.mock.calls[0]![0]).toMatchObject({ title: 'Notstopp in allen Ordnern', name: 'inbox-stop-all' })
    expect(api.inbox.manageChain).toHaveBeenCalledExactlyOnceWith({ action: 'emergency' })
  })

  it('ein unbestätigter Stopp steht als Zeile unter der Kopfzeile, sonst keine', () => {
    const running = { id: 'a', recipient: 'tester', status: 'running' }
    const uncertain = { id: 'b', recipient: 'reviewer', status: 'uncertain' }
    const { wrapper } = show({
      snapshot: { deliveries: [running, uncertain] as unknown as DeliverySnapshot['deliveries'] }
    })
    const rows = wrapper.findAll('.uncertain')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.text()).toBe('Stopp nicht bestätigt · reviewer · unklar')
  })
})

describe('Menü der Kopfzeile', () => {
  it('„Projekt einrichten …“ und „Migration prüfen …“ stehen im Menü und starten ihre Vorschau', async () => {
    const { wrapper, api } = show()
    const menu = wrapper.get('.inbox-header-menu')
    expect(wrapper.get('[data-inbox-more]').attributes('popovertarget')).toBe(menu.attributes('id'))
    expect(menu.text()).toContain('Projekt einrichten …')
    expect(menu.text()).toContain('Migration prüfen …')
    await menu.get('[data-inbox-setup]').trigger('click')
    await flushPromises()
    expect(api.inboxAccess.setup).toHaveBeenCalledExactlyOnceWith({ action: 'preview' })
    await menu.get('[data-inbox-migration]').trigger('click')
    await flushPromises()
    expect(api.inbox.migrate).toHaveBeenCalledExactlyOnceWith({ action: 'preview' })
  })

  it('bis die Inbox geladen ist, sind Pausieren, Notstopp und Menü gesperrt', () => {
    const { wrapper } = show({ ready: false })
    for (const name of ['data-inbox-pause', 'data-inbox-stop', 'data-inbox-more'])
      expect(wrapper.get(`[${name}]`).attributes('disabled')).toBeDefined()
  })

  it('bis die Zustellungen geladen sind, sind Pausieren, Notstopp und Menü gesperrt: Platzhalter schreiben nichts', () => {
    const { wrapper } = show({ unloaded: true })
    for (const name of ['data-inbox-pause', 'data-inbox-stop', 'data-inbox-more'])
      expect(wrapper.get(`[${name}]`).attributes('disabled'), name).toBeDefined()
  })

  it('die Aktion des Reiters steht vor den Aktionen der Inbox und bleibt kein Primärknopf', () => {
    const { wrapper } = show({ action: 'Neue Unterhaltung' })
    const create = wrapper.get('[data-inbox-create]')
    expect(create.text()).toContain('Neue Unterhaltung')
    expect(wrapper.findAll('.heading .primary')).toHaveLength(0)
  })
})
