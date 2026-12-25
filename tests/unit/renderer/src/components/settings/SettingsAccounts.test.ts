import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AccountState, AccountView } from '@src/shared/accounts/account'
import { absolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { targets, type ProviderPreferences } from '@src/shared/provider-settings'
import { instanceId } from '@src/shared/sessions/provider-target'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import SettingsAccounts from '@src/renderer/src/components/settings/SettingsAccounts.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const idOf = (id: string) => parse(instanceId, id)
const view = (id: string, name: string, folder: string, state?: AccountState): AccountView => ({
  id: idOf(id),
  provider: 'claude',
  name,
  folder,
  first: id === 'claude',
  startable: true,
  ...(state && { state })
})
const first = view('claude', 'Claude', '~/.claude', { kind: 'signed-in' })
const work = view('claude:arbeit', 'Arbeit', '~/.claude-arbeit', { kind: 'signed-out' })
const stored: ProviderPreferences = {
  primary: targets.background,
  folder: null,
  last: null,
  remember: false,
  disabled: [],
  file: null,
  policy: null
}

async function setup(list: AccountView[] = [first, work], folder = true) {
  const api = createFakeApi()
  let preferences = stored
  const add = vi.fn(async (_input: { name: string; folder: string; create: boolean }): Promise<unknown> => ({
    account: work
  }))
  const rename = vi.fn(async (_input: { id: string; name: string }): Promise<unknown> => ({ account: work }))
  const remove = vi.fn(async (_input: { id: string }): Promise<unknown> => ({ removed: true }))
  const check = vi.fn(async (_input: { id?: string }) => {})
  const save = vi.fn((input: Record<string, unknown>): unknown => {
    const { expected: _expected, confirm: _confirm, ...rest } = input
    preferences = { ...stored, ...rest }
    return { value: preferences }
  })
  api.answer(contract.accounts.list, () => list)
  api.answer(contract.accounts.add, add as never)
  api.answer(contract.accounts.rename, rename as never)
  api.answer(contract.accounts.remove, remove as never)
  api.answer(contract.accounts.check, check as never)
  api.answer(contract.accounts.chooseFolder, () => ({ folder: '~/anders' }))
  api.answer(contract.providers.preferences, () => ({ value: preferences }))
  api.answer(contract.providers.savePreferences, save as never)
  api.answer(contract.providers.quotaIds, () => [first.id])
  api.answer(contract.providers.quota, ({ instanceId: id }) => ({
    instanceId: id,
    source: 'account' as const,
    windows: [{ minutes: 300, used: 42, resetsAt: 1, reportedAt: 1 }]
  }))
  const { wrapper } = mountWithApp(SettingsAccounts, { api, attach: true })
  useAccountsStore().follow()
  mounted = wrapper
  if (folder) useEnvironmentStore().environment = { name: 'demo', path: absolutePath('/projekte/demo') }
  await flushPromises()
  const button = (name: string) =>
    wrapper.findAll('button').find((item) => (item.attributes('aria-label') ?? item.text()) === name)!
  const field = (name: string) => wrapper.get<HTMLInputElement>(`input[aria-label="${name}"]`)
  const click = async (name: string) => {
    await button(name).trigger('click')
    await flushPromises()
  }
  const focused = () =>
    document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim()
  const setPreferences = (next: Partial<ProviderPreferences>) => (preferences = { ...preferences, ...next })
  return { api, wrapper, button, field, click, focused, add, rename, remove, check, save, setPreferences }
}

describe('Anbieter › Konten (mehrere-konten/06)', () => {
  it.each([
    ['account', '5 Stunden 42\u00a0%'],
    ['chat', undefined]
  ] as const)('zeigt am Konto von Codex nur Fenster der CLI, nicht des Chats (%s, D18)', async (source, shown) => {
    const codex: AccountView = { ...view('codex', 'Codex', '~/.codex'), provider: 'codex', first: true, fixed: true }
    const api = createFakeApi()
    api.answer(contract.accounts.list, () => [codex])
    api.answer(contract.accounts.check, () => {})
    api.answer(contract.providers.quotaIds, () => [codex.id])
    api.answer(contract.providers.quota, () => ({
      instanceId: codex.id,
      source,
      windows: [{ minutes: 300, used: 42, resetsAt: 1, reportedAt: 1 }]
    }))
    const { wrapper } = mountWithApp(SettingsAccounts, { api })
    useAccountsStore().follow()
    mounted = wrapper
    await flushPromises()
    const detail = wrapper.get('[data-account="codex"] .account-detail').text()
    expect(detail).toBe(['~/.codex', shown].filter(Boolean).join(' · '))
  })

  it('zeigt Name, Ordner, Kontingent und Zustand jedes Kontos und liest den Zustand beim Öffnen', async () => {
    const { wrapper, check, api, button } = await setup()
    const rows = wrapper.findAll('.account-row').map((row) => row.text().replaceAll('\u00a0', ' '))
    expect(rows[0]).toContain('Claude~/.claude · 5 Stunden 42 %angemeldet')
    expect(rows[1]).toContain('Arbeit~/.claude-arbeitabgemeldet')
    expect(check).toHaveBeenCalledExactlyOnceWith({})
    expect(button('„Claude“ entfernen')).toBeUndefined()
    // Ungelesen steht kein Wort da; der Zustand kommt mit der Liste nach.
    api.emit('accounts.changed', [first, view('claude:arbeit', 'Arbeit', '~/.claude-arbeit')])
    await flushPromises()
    expect(wrapper.findAll('.account-state')[1]!.text()).toBe('')
  })

  it('schlägt den Ordner nach dem Namen vor, bis er von Hand geändert ist, und trägt ein', async () => {
    const { wrapper, field, click, focused, add, check } = await setup()
    await click('Konto hinzufügen …')
    expect(focused()).toBe('Name')
    await field('Name').setValue('Kunde A')
    expect(field('Ordner').element.value).toBe('~/.claude-kunde-a')
    await click('Wählen …')
    await field('Name').setValue('Kunde B')
    expect(field('Ordner').element.value).toBe('~/anders')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(add).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ provider: 'claude', name: 'Kunde B', folder: '~/anders', create: false })
    )
    expect(wrapper.find('form').exists()).toBe(false)
    expect(focused()).toBe('Konto hinzufügen …')
    expect(check).toHaveBeenLastCalledWith({ id: work.id })
  })

  it('fragt, bevor es einen fehlenden Ordner leer anlegt', async () => {
    const { wrapper, field, click, focused, add } = await setup()
    add.mockResolvedValueOnce({ reason: 'folder-missing' })
    await click('Konto hinzufügen …')
    await field('Name').setValue('Labor')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('~/.claude-labor leer anlegen?')
    expect(focused()).toBe('Abbrechen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(add.mock.calls.map(([input]) => input.create)).toEqual([false, true])
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('zeigt jeden Grund an seinem Feld; ein vergebener Name steht sofort da', async () => {
    const { wrapper, field, click, button, add } = await setup()
    await click('Konto hinzufügen …')
    await field('Name').setValue('arbeit')
    expect(wrapper.get('form .problem').text()).toBe('Name vergeben')
    expect(field('Name').attributes('aria-invalid')).toBe('true')
    expect(button('Hinzufügen').attributes('disabled')).toBeDefined()
    await field('Name').setValue('Neu')
    add.mockResolvedValueOnce({ reason: 'duplicate-folder' }).mockResolvedValueOnce({ reason: 'unsaved' })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get(`#${CSS.escape(field('Ordner').attributes('aria-describedby')!)}`).text()).toBe(
      'Ordner schon eingetragen'
    )
    await field('Ordner').setValue('~/x')
    expect(wrapper.find('form .problem').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('form [role="alert"]').text()).toBe('Nicht gespeichert')
    await wrapper.get('form').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('benennt in der Zeile um: Enter speichert, Esc bricht ab, der Fokus geht zurück', async () => {
    const { field, click, focused, rename, wrapper } = await setup()
    await click('„Arbeit“ umbenennen')
    expect(focused()).toBe('Name')
    await field('Name').setValue('claude')
    expect(wrapper.get('.problem').text()).toBe('Name vergeben')
    await field('Name').trigger('keydown', { key: 'Enter' })
    expect(rename).not.toHaveBeenCalled()
    await field('Name').setValue(' Firma ')
    await field('Name').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(rename).toHaveBeenCalledExactlyOnceWith({ id: work.id, name: 'Firma' })
    expect(focused()).toBe('„Arbeit“ umbenennen')
    await click('„Claude“ umbenennen')
    await field('Name').setValue('Privat')
    await field('Name').trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(rename).toHaveBeenCalledOnce()
    expect(focused()).toBe('„Claude“ umbenennen')
  })

  it('fragt vor dem Entfernen und nennt den Grund, solange Sessions laufen', async () => {
    const { click, focused, remove, wrapper, button } = await setup()
    await click('„Arbeit“ entfernen')
    const alert = () => wrapper.get('[role="alert"]').text()
    expect(alert()).toBe('„Arbeit“ aus Minimap entfernen?')
    expect(focused()).toBe('Abbrechen')
    remove.mockResolvedValueOnce({ reason: 'sessions-running', running: 2 })
    await click('Entfernen')
    expect(alert()).toBe('2 Sessions von „Arbeit“ laufen.')
    expect(button('Entfernen')).toBeUndefined()
    expect(focused()).toBe('Schließen')
    await click('Schließen')
    expect(focused()).toBe('„Arbeit“ entfernen')
    await click('„Arbeit“ entfernen')
    remove.mockResolvedValueOnce({ reason: 'sessions-unknown' })
    await click('Entfernen')
    expect(alert()).toBe('Laufende Sessions nicht feststellbar')
    await click('Schließen')
    await click('„Arbeit“ entfernen')
    await click('Entfernen')
    expect(remove).toHaveBeenCalledTimes(3)
    expect(focused()).toBe('Konto hinzufügen …')
  })
})

describe('Standardkonto (mehrere-konten/06, C2)', () => {
  const everywhere = 'select[name="default-account"]'
  const here = 'select[name="default-account-folder"]'

  it('steht erst mit mehr als einem Konto da, für diesen Ordner nur mit offenem Ordner', async () => {
    const single = await setup([first])
    expect(single.wrapper.find(everywhere).exists()).toBe(false)
    single.wrapper.unmount()
    const without = await setup([first, work], false)
    expect(without.wrapper.find(everywhere).exists()).toBe(true)
    expect(without.wrapper.find(here).exists()).toBe(false)
  })

  it('speichert jede Wahl für sich; ohne eigene Wahl gilt im Ordner das globale Konto', async () => {
    const { wrapper, save } = await setup()
    const value = (select: string) => wrapper.get<HTMLSelectElement>(select).element.value
    expect([value(everywhere), value(here)]).toEqual(['claude', ''])
    await wrapper.get(everywhere).setValue(work.id)
    await flushPromises()
    expect(save.mock.lastCall![0]).toMatchObject({ account: work.id, primary: targets.background, confirm: false })
    expect(save.mock.lastCall![0]).not.toHaveProperty('folderAccount')
    expect(wrapper.get(`${here} option`).text()).toBe('Arbeit')
    await wrapper.get(here).setValue('claude')
    await flushPromises()
    expect(save.mock.lastCall![0]).toMatchObject({ account: work.id, folderAccount: 'claude' })
    await wrapper.get(here).setValue('')
    await flushPromises()
    expect(save.mock.lastCall![0]).not.toHaveProperty('folderAccount')
  })

  it('zeigt im Worktree ohne eigene Wahl das Standardkonto des Hauptprojekts (mehrere-konten/21)', async () => {
    const { wrapper, setPreferences, save } = await setup()
    setPreferences({ inheritedAccount: work.id })
    await useProviderSettingsStore().load()
    await flushPromises()
    expect(wrapper.get<HTMLSelectElement>(here).element.value).toBe('')
    expect(wrapper.get(`${here} option`).text()).toBe('Arbeit')
    await wrapper.get(here).setValue('claude')
    await flushPromises()
    expect(save.mock.lastCall![0]).toMatchObject({ folderAccount: 'claude' })
    expect(save.mock.lastCall![0]).not.toHaveProperty('expected.inheritedAccount')
  })

  it('schreibt nach einer Änderung von anderswo auf den neuen Stand und lässt sie stehen', async () => {
    const { wrapper, save, setPreferences } = await setup()
    save.mockImplementationOnce(() => {
      setPreferences({ remember: true })
      return { reason: 'stale' }
    })
    await wrapper.get(everywhere).setValue(work.id)
    await flushPromises()
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.lastCall![0]).toMatchObject({ account: work.id, remember: true, expected: { remember: true } })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('nennt ein entferntes Standardkonto auch bei nur noch einem Konto, bis ein anderes gewählt ist (mehrere-konten/08)', async () => {
    const { wrapper, setPreferences, save } = await setup([first, work])
    setPreferences({ account: idOf('claude:weg') })
    await useProviderSettingsStore().load()
    useAccountsStore().accounts = [first]
    await flushPromises()
    const select = wrapper.get<HTMLSelectElement>(everywhere)
    expect(select.element.selectedOptions[0]!.text).toBe('Entferntes Konto')
    expect(wrapper.get(`${here} option`).text()).toBe('Entferntes Konto')
    await select.setValue('claude')
    await flushPromises()
    expect(save.mock.lastCall![0]).toMatchObject({ account: 'claude' })
    expect(wrapper.find(everywhere).exists()).toBe(false)
  })

  describe('Konten in diesem Projekt (mehrere-konten/18)', () => {
    const only = 'input[name=accounts-folder]'
    const box = (wrapper: Awaited<ReturnType<typeof setup>>['wrapper'], id: string) =>
      wrapper.get<HTMLInputElement>(`[data-setting="account-${id}"] input`)

    it('gilt ohne Auswahl für alle; eingeschaltet sind erst alle gewählt, jeder Haken speichert sofort', async () => {
      const { wrapper, save } = await setup()
      expect(wrapper.get<HTMLInputElement>(only).element.checked).toBe(false)
      expect(wrapper.find('[data-setting="account-claude"]').exists()).toBe(false)
      await wrapper.get(only).setValue(true)
      await flushPromises()
      expect(save.mock.lastCall![0]).toMatchObject({ folderAccounts: ['claude', work.id] })
      await box(wrapper, work.id).setValue(false)
      await flushPromises()
      expect(save.mock.lastCall![0]).toMatchObject({ folderAccounts: ['claude'] })
      await wrapper.get(only).setValue(false)
      await flushPromises()
      expect(save.mock.lastCall![0]).not.toHaveProperty('folderAccounts')
    })
    it('zeigt ein später eingetragenes Konto aus', async () => {
      const { wrapper, setPreferences } = await setup()
      setPreferences({ folderAccounts: [first.id] })
      await useProviderSettingsStore().load()
      await flushPromises()
      expect(box(wrapper, first.id).element.checked).toBe(true)
      expect(box(wrapper, work.id).element.checked).toBe(false)
    })
    it('nennt Konten, die ein übergeordnetes Projekt ausschaltet', async () => {
      const { wrapper, setPreferences } = await setup()
      setPreferences({ inheritedAccounts: [first.id] } as never)
      await useProviderSettingsStore().load()
      await flushPromises()
      expect(wrapper.text()).toMatch(/Durch das übergeordnete Projekt aus: .*Arbeit/)
    })
    it('sagt, wenn das Projekt eines Worktrees nicht feststellbar ist (mehrere-konten/21)', async () => {
      const { wrapper, setPreferences } = await setup()
      setPreferences({ inheritedAccounts: [], projectUnknown: true } as never)
      await useProviderSettingsStore().load()
      await flushPromises()
      expect(wrapper.text()).toContain('Projekt dieses Worktrees nicht feststellbar')
      expect(wrapper.text()).not.toContain('Durch das übergeordnete Projekt aus')
    })
    it('fehlt ohne offenen Ordner und bei einem einzigen Konto', async () => {
      expect((await setup([first, work], false)).wrapper.find(only).exists()).toBe(false)
      mounted?.unmount()
      expect((await setup([first])).wrapper.find(only).exists()).toBe(false)
    })
    it('setzt den Haken nach einem Schreibfehler zurück', async () => {
      const { wrapper, save } = await setup()
      save.mockReturnValue({ reason: 'unavailable' })
      await wrapper.get(only).setValue(true)
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe('Nicht gespeichert')
      expect(wrapper.get<HTMLInputElement>(only).element.checked).toBe(false)
    })
  })

  it('zeigt nach einem Schreibfehler wieder, was gilt', async () => {
    const { wrapper, save } = await setup()
    save.mockReturnValue({ reason: 'unavailable' })
    await wrapper.get(everywhere).setValue(work.id)
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Nicht gespeichert')
    expect(wrapper.get<HTMLSelectElement>(everywhere).element.value).toBe('claude')
  })
})
