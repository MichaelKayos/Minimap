import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { defaultDeliverySettings, type DeliverySnapshot } from '@src/shared/agent-inbox/delivery'
import { SETTINGS_GROUPS, type SectionId } from '@src/renderer/src/settings/settings-sections'
import { useInboxDelivery } from '@src/renderer/src/stores/inbox-delivery'
import { useInboxViewStore } from '@src/renderer/src/stores/inbox-view'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
import SettingsPage from '@src/renderer/src/components/settings/SettingsPage.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const snapshot: DeliverySnapshot = {
  revision: 1,
  deliveries: [],
  settings: { ...defaultDeliverySettings, hourly: 12 },
  pausedThreads: [],
  authStatus: 'signed-in',
  journalAvailable: true
}

async function settled(): Promise<void> {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

async function page(section: SectionId, options: { loaded?: boolean } = {}) {
  const result = mountWithApp(SettingsPage, {
    attach: true,
    api: {
      inbox: {
        background: vi.fn().mockResolvedValue('off'),
        configureDelivery: vi.fn().mockResolvedValue({ ok: true }),
        reviewRoles: vi.fn().mockResolvedValue({ value: [] }),
        diagnose: vi.fn().mockResolvedValue({ reason: 'unavailable' })
      },
      inboxAccess: { list: vi.fn().mockResolvedValue({ value: { grants: [], trust: 'approval' } }) },
      inboxExchange: { run: vi.fn().mockResolvedValue({ state: 'templates', items: [] }) }
    }
  })
  mounted = result.wrapper
  if (options.loaded !== false) {
    useInboxDelivery(result.pinia).snapshot = snapshot
    useInboxViewStore(result.pinia).ready = true
  }
  useSettingsPageStore(result.pinia).open(section)
  await settled()
  return result
}

const inner = (wrapper: Awaited<ReturnType<typeof page>>['wrapper']) => wrapper.get('.settings-page-inner')

/** Jede bisherige Einstellung der Inbox und ihr neuer Abschnitt (Plan Entscheidungen 6 und 13). */
const HOMES: Record<(typeof SETTINGS_GROUPS.inbox)[number], string[]> = {
  'inbox-messages': ['density', 'overview', 'archive', 'alerts', 'quiet', 'background'],
  'inbox-execution': [
    'limits',
    'limit-concurrent',
    'limit-activations',
    'limit-delegations',
    'limit-turnminutes',
    'limit-chainminutes',
    'limit-stuckminutes',
    'limit-hourly',
    'limit-peragent',
    'limit-activechains',
    'limit-queue'
  ],
  'inbox-communication': ['trust', 'roles', 'grants'],
  'inbox-connections': ['diagnosis']
}

describe('Gruppe Inbox mit vier Abschnitten (app-rahmen/87)', () => {
  it('genau vier Unterpunkte in dieser Reihenfolge, jede bisherige Einstellung in genau einem', async () => {
    expect(SETTINGS_GROUPS.inbox).toEqual([
      'inbox-messages',
      'inbox-execution',
      'inbox-communication',
      'inbox-connections'
    ])
    for (const section of SETTINGS_GROUPS.inbox) {
      const { wrapper } = await page(section)
      const shown = inner(wrapper)
        .findAll('[data-setting]')
        .map((row) => row.attributes('data-setting'))
      for (const setting of HOMES[section]) expect(shown, `${section}: ${setting}`).toContain(setting)
      for (const other of SETTINGS_GROUPS.inbox.filter((one) => one !== section))
        for (const setting of HOMES[other]) expect(shown, `${section} ohne ${setting}`).not.toContain(setting)
      mounted?.unmount()
      mounted = undefined
    }
  })

  it('Pausieren, Notstopp, Pause je Agent, Projekt einrichten, Migration, Breitenregler und Austausch stehen in keinem Abschnitt', async () => {
    for (const section of SETTINGS_GROUPS.inbox) {
      const { wrapper } = await page(section)
      const text = inner(wrapper).text()
      for (const word of [
        'Pausieren',
        'Fortsetzen',
        'Notstopp',
        'Projekt einrichten',
        'Migration',
        'Austausch und globale Vorlagen'
      ])
        expect(text, `${section}: ${word}`).not.toContain(word)
      expect(inner(wrapper).find('input[type=range]').exists()).toBe(false)
      // Die Aktionen stehen in der Kopfzeile der Inbox (app-rahmen/88, InboxToolbar.test.ts).
      expect(inner(wrapper).find('.inbox-header-actions, .inbox-setup, .migration').exists()).toBe(false)
      mounted?.unmount()
      mounted = undefined
    }
  })

  it('die Zugriffe stehen nur unter Kommunikation', async () => {
    const communication = await page('inbox-communication')
    expect(inner(communication.wrapper).get('h2[data-setting=grants]').text()).toContain('Zugriffe')
    communication.wrapper.unmount()
    mounted = undefined
    const connections = await page('inbox-connections')
    expect(inner(connections.wrapper).text()).not.toContain('Zugriffe')
  })
})

describe('Inbox › Nachrichten (app-rahmen/87)', () => {
  it('Dichte als Zeile; bis das Gedächtnis geladen ist, schreibt sie nichts', async () => {
    const { wrapper, api } = await page('inbox-messages', { loaded: false })
    const compact = inner(wrapper).get('[data-setting=density] [data-density=compact]')
    expect(compact.attributes('disabled')).toBeDefined()
    useInboxViewStore().ready = true
    await flushPromises()
    await compact.trigger('click')
    expect(compact.attributes('aria-pressed')).toBe('true')
    expect(api.inbox.updateView).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'preferences', value: expect.objectContaining({ compact: true }) })
    )
  })

  it('Rückkehr: Übersicht und Archivieren schreiben ins Gedächtnis der Inbox', async () => {
    const { wrapper, api } = await page('inbox-messages')
    await inner(wrapper).get('[name=overview]').setValue(true)
    expect(useInboxViewStore().preferences.overview).toBe(true)
    await inner(wrapper).get('select[name=archive]').setValue('30')
    expect(api.inbox.updateView).toHaveBeenLastCalledWith({ kind: 'archiveDays', days: 30 })
  })

  it('Hintergrundbetrieb als Zeile unter seiner Unterüberschrift', async () => {
    const { wrapper } = await page('inbox-messages')
    expect(
      inner(wrapper)
        .findAll('h2')
        .map((heading) => heading.text())
    ).toContain('Hintergrundbetrieb')
    expect(inner(wrapper).get('[data-setting=background]').text()).toBe(
      'Weiter ausführen, wenn der Ordner geschlossen ist'
    )
  })
})

describe('Inbox › Ausführung: Grenzen als Zahlenfelder (app-rahmen/87)', () => {
  const field = (wrapper: Awaited<ReturnType<typeof page>>['wrapper'], name: string) =>
    inner(wrapper).get<HTMLInputElement>(`input[name="limit-${name}"]`)

  it('ein gültiger Wert gilt beim Verlassen und schreibt alle übrigen Grenzen unverändert mit', async () => {
    const { wrapper, api } = await page('inbox-execution')
    await field(wrapper, 'concurrent').setValue('5')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenCalledExactlyOnceWith({
      settings: { ...snapshot.settings, concurrent: 5 }
    })
  })

  it('eine freie Grenze leer heißt „Ohne Grenze“ und löscht den Schlüssel', async () => {
    const { wrapper, api } = await page('inbox-execution')
    expect(field(wrapper, 'queue').element.value).toBe('')
    expect(field(wrapper, 'queue').attributes('placeholder')).toBe('Ohne Grenze')
    expect(field(wrapper, 'hourly').element.value).toBe('12')
    await field(wrapper, 'hourly').setValue('')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenCalledExactlyOnceWith({ settings: defaultDeliverySettings })
  })

  it('ein ungültiger Wert nennt den Bereich und schreibt nicht', async () => {
    const { wrapper, api } = await page('inbox-execution')
    await field(wrapper, 'concurrent').setValue('40')
    await field(wrapper, 'hourly').setValue('0')
    await field(wrapper, 'concurrent').setValue('')
    await flushPromises()
    expect(inner(wrapper).get('[data-setting=limit-concurrent] .state.error').text()).toBe('1 bis 32')
    expect(inner(wrapper).get('[data-setting=limit-hourly] .state.error').text()).toBe('1 bis 10000')
    expect(api.inbox.configureDelivery).not.toHaveBeenCalled()
  })

  it('bis die Zustellungen geladen sind, sind die Felder gesperrt und der Abschnitt sagt „Nicht geladen“', async () => {
    const { wrapper } = await page('inbox-execution', { loaded: false })
    expect(field(wrapper, 'concurrent').attributes('disabled')).toBeDefined()
    expect(inner(wrapper).get('.settings-section-state').text()).toBe('Nicht geladen')
  })

  it('zwei schnelle Änderungen: Die zweite baut auf der ersten auf, nicht auf dem alten Stand', async () => {
    const { wrapper, api } = await page('inbox-execution')
    await field(wrapper, 'concurrent').setValue('5')
    await field(wrapper, 'activations').setValue('7')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenLastCalledWith({
      settings: { ...snapshot.settings, concurrent: 5, activations: 7 }
    })
  })

  it('scheitert eine Änderung, baut die nächste wieder auf dem gespeicherten Stand auf', async () => {
    const { wrapper, api } = await page('inbox-execution')
    api.inbox.configureDelivery.mockResolvedValueOnce({ reason: 'unavailable' })
    await field(wrapper, 'concurrent').setValue('5')
    await flushPromises()
    await field(wrapper, 'activations').setValue('7')
    await flushPromises()
    expect(api.inbox.configureDelivery).toHaveBeenLastCalledWith({ settings: { ...snapshot.settings, activations: 7 } })
  })
})

describe('Inbox › Verbindungen und Diagnose (app-rahmen/87; mcp-server/09, Q28)', () => {
  it('statt der MCP-Konfiguration ein Verweis auf die Gruppe „MCP-Server“, darunter die Diagnose', async () => {
    const { wrapper, api } = await page('inbox-connections')
    expect(inner(wrapper).text()).not.toContain('MCP-Konfiguration')
    expect(inner(wrapper).find('[data-copy]').exists()).toBe(false)
    expect(api.inboxAccess.configuration).not.toHaveBeenCalled()
    expect(inner(wrapper).find('[data-setting=diagnosis] .inbox-diagnosis').exists()).toBe(true)
    await inner(wrapper).get('[data-link="mcp-server"]').trigger('click')
    await settled()
    expect(useViewStore().page).toBe('settings')
    expect(useSettingsPageStore().section).toBe('mcp-server')
  })
})
