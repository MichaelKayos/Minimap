/** Kontowahl im Dialog „Neue Session“ (mehrere-konten/08, Kriterien 1 bis 4). */
import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { parse } from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AccountState, AccountView } from '@src/shared/accounts/account'
import { contract } from '@src/shared/contract'
import { native } from '@src/shared/contract/native'
import { targets, type AccountDefaults } from '@src/shared/provider-settings'
import { accountId } from '@src/shared/sessions/native-values'
import { instanceId } from '@src/shared/sessions/provider-target'
import type { LoginOutcome } from '@src/renderer/src/settings/accounts'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { mountDialog, startButton, type Mounted } from './new-session-dialog-fakes'

vi.mock('@xterm/xterm', async () => ({ Terminal: (await import('../terminal/xterm.testutil')).FakeTerminal }))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit = vi.fn()
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({ loadTerminalFont: () => Promise.resolve() }))

const id = (text: string) => parse(instanceId, text)
const view = (key: string, name: string, state?: AccountState): AccountView => ({
  id: id(key),
  provider: 'claude',
  name,
  folder: '~/' + name,
  first: key === 'claude',
  startable: state?.kind !== 'duplicate',
  ...(state && { state })
})
const signedIn = { kind: 'signed-in' } as const
const claude = view('claude', 'Claude', signedIn)
const work = (state?: AccountState) => view('claude:arbeit', 'Arbeit', state)
const customer = view('claude:kunde', 'Kunde', signedIn)

let open: Mounted | undefined
afterEach(() => {
  open?.unmount()
  open = undefined
})

interface World {
  defaults?: { account?: string; folderAccount?: string }
  /** Die Konten, die im Projekt gelten (mehrere-konten/18). */
  only?: string[]
  target?: typeof targets.background | typeof targets.claudeChat
}
async function setup(accounts: AccountView[], { defaults = {}, only, target = targets.background }: World = {}) {
  const pinia = createPinia()
  const stored = Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, id(value)])) as AccountDefaults
  const quota = vi.fn(async ({ instanceId: key }: { instanceId: string }) => ({
    instanceId: id(key),
    source: 'account' as const,
    windows: [{ minutes: 300, used: key === 'claude' ? 10 : 42 }]
  }))
  const { wrapper, api } = await mountDialog(
    undefined,
    {
      providers: {
        preferences: async () => ({
          value: {
            ...{ primary: target, folder: null, last: null, remember: false, disabled: [] },
            ...{ file: null, policy: null, ...stored, ...(only && { folderAccounts: only.map(id) }) }
          }
        }),
        targets: async () => [targets.background, targets.claudeChat, targets.chat],
        quotaIds: async () => accounts.map((account) => account.id),
        quota: quota as never
      }
    },
    pinia
  )
  open = wrapper
  let end!: (outcome: LoginOutcome) => void
  const login = vi.fn(() => new Promise<LoginOutcome>((resolve) => (end = resolve)))
  api.answer(contract.accounts.list, () => accounts)
  api.answer(contract.accounts.check, () => undefined)
  api.answer(contract.accounts.loginOptions, () => ({ methods: ['subscription'], signOut: true }))
  api.answer(contract.accounts.login, login as never)
  useAccountsStore(pinia).follow()
  await flushPromises()
  const field = () => wrapper.find<HTMLSelectElement>('select[name=session-account]')
  const finish = async (outcome: LoginOutcome) => {
    end(outcome)
    await flushPromises()
  }
  const started = () => wrapper.emitted('start')?.map(([request]) => request)
  return { wrapper, api, pinia, field, login, finish, started }
}
const blocked = (wrapper: Mounted) => startButton(wrapper).attributes('disabled') !== undefined
const options = (field: () => { findAll: Mounted['findAll'] }) =>
  field()
    .findAll('option')
    .map((option) => [option.text(), option.attributes('disabled') === undefined])

describe('Kontowahl im Startdialog', () => {
  it('erscheint nur mit mehr als einem Konto, vorbelegt mit dem Standardkonto des Ordners, sonst dem globalen', async () => {
    const one = await setup([claude])
    expect(one.field().exists()).toBe(false)
    one.wrapper.unmount()
    const global = await setup([claude, work(signedIn), customer], { defaults: { account: 'claude:arbeit' } })
    expect(global.field().element.value).toBe('claude:arbeit')
    global.wrapper.unmount()
    const defaults = { account: 'claude:arbeit', folderAccount: 'claude:kunde' }
    const folder = await setup([claude, work(signedIn), customer], { defaults })
    expect(folder.field().element.value).toBe('claude:kunde')
    await folder.wrapper.get('select.session-provider').setValue('codex')
    expect(folder.field().exists()).toBe(false)
  })

  it('bietet nur die Konten des Projekts an (mehrere-konten/18)', async () => {
    const { wrapper, field } = await setup([claude, work(signedIn), customer], { only: ['claude', 'claude:kunde'] })
    expect(options(field)).toEqual([
      ['Claude', true],
      ['Kunde', true]
    ])
    expect(blocked(wrapper)).toBe(false)
  })
  it.each([[['claude:kunde']], [[]]])(
    'lässt ein im Projekt ausgeschaltetes Standardkonto gewählt und sperrt „Starten“ mit dem Grund (%j)',
    async (only) => {
      const { wrapper, field, started } = await setup([claude, work(signedIn), customer], { only })
      expect(field().element.selectedOptions[0]!.text).toBe('Claude · in diesem Projekt aus')
      expect(blocked(wrapper)).toBe(true)
      expect(startButton(wrapper).attributes('title')).toBe('Claude · in diesem Projekt aus')
      await wrapper.trigger('keydown', { key: 'Enter', ctrlKey: true })
      expect(started()).toBeUndefined()
    }
  )

  it('startet im gewählten Konto und nennt ohne Wahl keins', async () => {
    const { wrapper, field, started } = await setup([claude, work(signedIn)])
    await field().setValue('claude:arbeit')
    await startButton(wrapper).trigger('click')
    expect(started()).toEqual([expect.objectContaining({ providerId: 'claude', account: 'claude:arbeit' })])
    wrapper.unmount()
    const one = await setup([claude])
    await startButton(one.wrapper).trigger('click')
    expect(one.started()?.[0]).not.toHaveProperty('account')
  })

  it('steht unter der Statuszeile von Anbieter und Art, darunter die Kontingentfenster des gewählten Kontos (C3)', async () => {
    const { wrapper, field } = await setup([claude, work(signedIn)])
    const choice = wrapper.get('.account-choice')
    const row = wrapper.get('.target-row').element
    expect(row.compareDocumentPosition(choice.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(choice.get('[role=status]').text()).toMatch(/^5 Stunden 10\s%$/)
    await field().setValue('claude:arbeit')
    expect(choice.get('[role=status]').text()).toMatch(/^5 Stunden 42\s%$/)
  })

  it('zeigt die Kontingentfenster auch dem Konto am Limit: Gerade dort zählen sie (mehrere-konten/08)', async () => {
    const defaults = { folderAccount: 'claude:arbeit' }
    const { wrapper } = await setup([claude, work({ kind: 'limited' })], { defaults })
    expect(wrapper.get('.account-choice [role=status]').text()).toMatch(/^5 Stunden 42\s%$/)
  })

  it('lässt das Standardkonto am Limit gewählt und sperrt „Starten“ mit dem Grund (C3)', async () => {
    const defaults = { folderAccount: 'claude:arbeit' }
    const { wrapper, field, started } = await setup([claude, work({ kind: 'limited' })], { defaults })
    expect(field().element.value).toBe('claude:arbeit')
    expect(field().element.selectedOptions[0]!.text).toBe('Arbeit · Limit erreicht')
    expect(blocked(wrapper)).toBe(true)
    expect(startButton(wrapper).attributes('title')).toBe('Limit erreicht')
    await wrapper.trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(started()).toBeUndefined()
    await field().setValue('claude')
    expect(blocked(wrapper)).toBe(false)
  })

  it.each<[AccountState, string]>([
    [{ kind: 'limited' }, 'Arbeit · Limit erreicht'],
    [{ kind: 'unreachable' }, 'Arbeit · nicht erreichbar'],
    [{ kind: 'duplicate', name: 'Claude' }, 'Arbeit · gleiches Konto wie „Claude“']
  ])('zeigt ein nicht bereites Konto mit seinem Zustand, nicht wählbar (%o)', async (state, text) => {
    const { field } = await setup([claude, work(state)])
    expect(options(field)).toEqual([
      ['Claude', true],
      [text, false]
    ])
  })

  it('hält ein Konto ohne gelesenen Zustand nicht auf (D14)', async () => {
    const { wrapper, field, started } = await setup([claude, work()])
    expect(options(field)[1]).toEqual(['Arbeit', true])
    await field().setValue('claude:arbeit')
    await startButton(wrapper).trigger('click')
    expect(started()).toHaveLength(1)
  })

  it('weicht nicht aus, wenn das Standardkonto entfernt ist, auch mit nur einem Konto', async () => {
    const { wrapper, field, started } = await setup([claude], { defaults: { account: 'claude:weg' } })
    expect(field().element.selectedOptions[0]!.text).toBe('Entferntes Konto')
    expect(blocked(wrapper)).toBe(true)
    await field().setValue('claude')
    await startButton(wrapper).trigger('click')
    expect(started()).toEqual([expect.objectContaining({ account: 'claude' })])
  })

  it('sperrt nicht, weil das erste Konto abgemeldet ist, wenn ein anderes gewählt ist', async () => {
    const world = await setup([view('claude', 'Claude', { kind: 'signed-out' }), work(signedIn)], {
      defaults: { account: 'claude:arbeit' }
    })
    useStartupStore(world.pinia).providersStatus = {
      providers: [{ id: 'claude', state: 'signed-out' }],
      anyReady: false
    } as never
    await flushPromises()
    expect(blocked(world.wrapper)).toBe(false)
  })
})

describe('Anmelden im Startdialog (Q18, D14)', () => {
  const defaults = { folderAccount: 'claude:arbeit' }

  it('meldet das abgemeldete Konto an und startet danach mit allen Eingaben', async () => {
    const { wrapper, field, login, finish, started } = await setup([claude, work({ kind: 'signed-out' })])
    expect(options(field)[1]).toEqual(['Arbeit · abgemeldet', true])
    await wrapper.get('input[type=text]').setValue('Plan')
    await wrapper.get('textarea').setValue('Prüfen')
    await field().setValue('claude:arbeit')
    expect(startButton(wrapper).text()).toContain('Anmelden …')
    await startButton(wrapper).trigger('click')
    await flushPromises()
    expect(started()).toBeUndefined()
    expect(login).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 'claude:arbeit', action: 'sign-in', method: 'subscription' })
    )
    expect(field().attributes('disabled')).toBeDefined()
    expect(blocked(wrapper)).toBe(true)
    await finish({ done: true, state: signedIn })
    expect(started()).toEqual([
      expect.objectContaining({ name: 'Plan', prompt: 'Prüfen', account: 'claude:arbeit', providerId: 'claude' })
    ])
  })

  it('geht nicht weiter, wenn sich das Konto als doppelt erweist', async () => {
    const { wrapper, api, finish, started } = await setup([claude, work({ kind: 'signed-out' })], { defaults })
    await startButton(wrapper).trigger('click')
    await flushPromises()
    const duplicate = { kind: 'duplicate', name: 'Claude' } as const
    api.emit('accounts.changed', [claude, work(duplicate)])
    await finish({ done: true, state: duplicate })
    expect(started()).toBeUndefined()
    expect(blocked(wrapper)).toBe(true)
    expect(wrapper.find('.login-terminal').exists()).toBe(false)
  })

  it.each<[string, LoginOutcome, string]>([
    ['scheitert', { done: false, state: { kind: 'signed-out' } }, 'Anmeldung nicht abgeschlossen'],
    ['endet, aber abgemeldet bleibt', { done: true, state: { kind: 'signed-out' } }, 'Anmeldung nicht abgeschlossen'],
    ['nicht startet', { reason: 'busy' }, 'Schon in einem Terminal offen']
  ])('bleibt mit dem Grund stehen, wenn der Befehl %s', async (_name, outcome, text) => {
    const { wrapper, finish, started } = await setup([claude, work({ kind: 'signed-out' })], { defaults })
    await startButton(wrapper).trigger('click')
    await flushPromises()
    await finish(outcome)
    expect(wrapper.get('.account-sign-in [role=alert]').text()).toBe(text)
    // Das Terminal bleibt nur stehen, wenn ein Befehl lief; der Fokus geht an „Schließen“ (wie in der Kontenliste).
    expect(wrapper.find('.login-terminal').exists()).toBe('done' in outcome)
    expect(document.activeElement?.textContent?.trim()).toBe('Schließen')
    await wrapper.get('.account-sign-in button').trigger('click')
    await flushPromises()
    expect(document.activeElement?.getAttribute('name')).toBe('session-account')
    expect(started()).toBeUndefined()
  })

  it('bricht ab, ohne etwas zu starten oder zu verlieren', async () => {
    const { wrapper, finish, started } = await setup([claude, work({ kind: 'signed-out' })], { defaults })
    await wrapper.get('textarea').setValue('Prüfen')
    await startButton(wrapper).trigger('click')
    await flushPromises()
    await wrapper.get('.account-sign-in button').trigger('click')
    expect(wrapper.find('.account-sign-in').exists()).toBe(false)
    await finish({ done: true, state: signedIn })
    expect(started()).toBeUndefined()
    expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Prüfen')
  })

  it('startet den Chat nach dem Anmelden im selben Konto', async () => {
    const world = await setup([claude, work({ kind: 'signed-out' })], { defaults, target: targets.claudeChat })
    const { wrapper, api, finish } = world
    let ready = false
    const connection = vi.fn((_id: string) =>
      ready
        ? { state: 'ready' as const, subscription: true, accountId: parse(accountId, 'arbeit') }
        : { state: 'sign-in-required' as const, subscription: false, reason: 'signed-out' as const }
    )
    api.answer(native.connection, connection as never)
    api.answer(native.capabilities, () => ({
      value: {
        version: '1',
        features: { stream: 'confirmed', sandbox: 'confirmed' },
        profiles: ['read-only'],
        models: [{ id: 'm', efforts: [], defaultEffort: null }]
      }
    }))
    api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/repo', busy: false }] }))
    const opened = vi.fn(() => ({ reason: 'unavailable' as const }))
    api.answer(native.open, opened)
    await wrapper.get('textarea').setValue('Prüfen')
    await startButton(wrapper).trigger('click')
    await flushPromises()
    ready = true
    await finish({ done: true, state: signedIn })
    expect(opened).toHaveBeenCalledExactlyOnceWith({ providerId: 'claude:arbeit', folder: 'root' })
    expect(connection.mock.calls.every(([asked]) => asked === 'claude:arbeit')).toBe(true)
  })
})
