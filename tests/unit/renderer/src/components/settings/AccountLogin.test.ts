import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountState, AccountView } from '@src/shared/accounts/account'
import type { LoginOptions, LoginReason } from '@src/shared/accounts/login'
import { contract } from '@src/shared/contract'
import { instanceId } from '@src/shared/sessions/provider-target'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import SettingsAccounts from '@src/renderer/src/components/settings/SettingsAccounts.vue'
import type { LoginOutcome } from '@src/renderer/src/settings/accounts'
import { openTerminal } from '@tests/fakes/terminal-id'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { xterm } from '../terminal/xterm.testutil'

vi.mock('@xterm/xterm', async () => ({ Terminal: (await import('../terminal/xterm.testutil')).FakeTerminal }))
vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit = vi.fn()
  }
}))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))
vi.mock('@xterm/addon-web-links', () => ({ WebLinksAddon: class {} }))
vi.mock('@src/renderer/src/composables/use-terminal-font', () => ({ loadTerminalFont: () => Promise.resolve() }))

let mounted: { unmount(): void } | undefined
beforeEach(() => void (xterm.instances.length = 0))
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const account = (state?: AccountState): AccountView => ({
  id: parse(instanceId, 'claude'),
  provider: 'claude',
  name: 'Claude',
  folder: '~/.claude',
  first: true,
  startable: true,
  ...(state && { state })
})
const signedOut = account({ kind: 'signed-out' })
const signedIn = account({ kind: 'signed-in' })
const both: LoginOptions = { methods: ['subscription', 'console'], signOut: true }

async function setup(view: AccountView, options: LoginOptions | { reason: LoginReason } = both) {
  const api = createFakeApi()
  let end!: (outcome: LoginOutcome) => void
  const login = vi.fn(() => new Promise<LoginOutcome>((resolve) => (end = resolve)))
  api.answer(contract.accounts.list, () => [view])
  api.answer(contract.accounts.check, () => undefined)
  api.answer(contract.accounts.loginOptions, () => options)
  api.answer(contract.accounts.login, login as never)
  const { wrapper } = mountWithApp(SettingsAccounts, { api, attach: true })
  useAccountsStore().follow()
  mounted = wrapper
  await flushPromises()
  const button = (name: string) =>
    wrapper.findAll('button').find((item) => (item.attributes('aria-label') ?? item.text()) === name)
  const click = async (name: string) => {
    await button(name)!.trigger('click')
    await flushPromises()
  }
  const finish = async (outcome: LoginOutcome) => {
    end(outcome)
    await flushPromises()
  }
  const state = () => wrapper.get('.account-state').text()
  const focused = () =>
    document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim()
  return { api, wrapper, button, click, finish, login, state, focused }
}
const SIGN_IN = '„Claude“ anmelden …'
const SIGN_OUT = '„Claude“ abmelden …'

describe('Anmelden aus der Kontenliste (mehrere-konten/07)', () => {
  it('bietet Abo und Console an, wenn die CLI beides kennt, und startet die Wahl im Terminal', async () => {
    const { wrapper, button, click, finish, login, state, focused, api } = await setup(signedOut)
    expect(button(SIGN_OUT)).toBeUndefined()
    await click(SIGN_IN)
    expect(wrapper.text()).toContain('Womit anmelden?')
    expect(login).not.toHaveBeenCalled()
    expect(state()).toBe('Anmeldung im Terminal')
    await click('Console (API)')
    expect(login).toHaveBeenCalledExactlyOnceWith({
      id: 'claude',
      action: 'sign-in',
      method: 'console',
      size: { cols: 80, rows: 24 },
      connection: expect.any(String)
    })
    expect(xterm.instances[0]!.focused).toBe(true)
    // Mit dem Ende kommt der neue Zustand, ohne Neustart.
    api.emit('accounts.changed', [signedIn])
    await finish({ done: true, state: { kind: 'signed-in' } })
    expect(wrapper.find('.login-terminal').exists()).toBe(false)
    expect(state()).toBe('angemeldet')
    expect(focused()).toBe(SIGN_OUT)
  })

  it('fragt nicht, wenn die CLI nur das Abo kennt', async () => {
    const { wrapper, click, login } = await setup(signedOut, { methods: ['subscription'], signOut: true })
    await click(SIGN_IN)
    expect(wrapper.text()).not.toContain('Womit anmelden?')
    expect(login).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ method: 'subscription' }))
  })

  it.each([
    [{ methods: [], signOut: true }, 'Befehl fehlt in der installierten CLI'],
    [{ reason: 'unreadable' }, 'Hilfe der CLI nicht lesbar']
  ] as const)('sperrt den Knopf und nennt den Grund (%o)', async (options, reason) => {
    const { wrapper, button } = await setup(
      signedOut,
      'reason' in options ? options : { ...options, methods: [...options.methods] }
    )
    const signIn = button(SIGN_IN)!
    expect(signIn.attributes('disabled')).toBeDefined()
    expect(wrapper.get(`#${CSS.escape(signIn.attributes('aria-describedby')!)}`).text()).toBe(reason)
  })

  it('zeigt die Ausgabe seines Terminals und schickt, was der Nutzer tippt', async () => {
    const { api, click, login } = await setup(signedOut, { methods: ['subscription'], signOut: true })
    await click(SIGN_IN)
    const { connection } = (login.mock.calls as unknown as [{ connection: string }][])[0]![0]
    const terminalId = openTerminal(api, connection, 5, 'start')
    api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data: 'Code:' })
    expect(xterm.instances[0]!.written).toEqual(['Code:'])
    xterm.instances[0]!.type('abc\r')
    expect(api.terminal.write).toHaveBeenCalledExactlyOnceWith({ terminalId, connection, data: 'abc\r' })
  })

  it('bleibt nach einem Fehler offen und nennt ihn; Schließen gibt den Fokus zurück', async () => {
    const { wrapper, click, finish, focused } = await setup(signedOut, { methods: ['subscription'], signOut: true })
    await click(SIGN_IN)
    await finish({ done: false, state: { kind: 'signed-out' } })
    expect(wrapper.get('[role="alert"]').text()).toBe('Anmeldung nicht abgeschlossen')
    expect(wrapper.find('.login-terminal').exists()).toBe(true)
    expect(focused()).toBe('Schließen')
    await click('Schließen')
    expect(focused()).toBe(SIGN_IN)
  })

  it('nennt es einen Fehler, wenn der Befehl endet, das Konto aber abgemeldet bleibt', async () => {
    const { wrapper, click, finish, focused } = await setup(signedOut, { methods: ['subscription'], signOut: true })
    await click(SIGN_IN)
    await finish({ done: true, state: { kind: 'signed-out' } })
    expect(wrapper.get('[role="alert"]').text()).toBe('Anmeldung nicht abgeschlossen')
    expect(focused()).toBe('Schließen')
  })

  it('beendet den Befehl mit „Abbrechen“', async () => {
    const { api, wrapper, click, login } = await setup(signedOut, { methods: ['subscription'], signOut: true })
    await click(SIGN_IN)
    const { connection } = (login.mock.calls as unknown as [{ connection: string }][])[0]![0]
    await click('Abbrechen')
    expect(api.accounts.closeLogin).toHaveBeenCalledExactlyOnceWith({ connection })
    expect(wrapper.find('.login-terminal').exists()).toBe(false)
  })
})

describe('Abmelden aus der Kontenliste (mehrere-konten/07)', () => {
  it('startet sofort und nennt den Grund, solange Sessions laufen', async () => {
    const { wrapper, click, finish, login, state } = await setup(signedIn)
    await click(SIGN_OUT)
    expect(state()).toBe('Abmeldung im Terminal')
    expect(login).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ action: 'sign-out' }))
    await finish({ reason: 'sessions-running', running: 2 })
    expect(wrapper.get('[role="alert"]').text()).toBe('2 Sessions von „Claude“ laufen.')
    expect(wrapper.find('.login-terminal').exists()).toBe(false)
  })

  it('ist ohne `logout` in der CLI gesperrt; ohne gelesenen Zustand steht kein Knopf da', async () => {
    const { button } = await setup(signedIn, { methods: ['subscription'], signOut: false })
    expect(button(SIGN_OUT)!.attributes('disabled')).toBeDefined()
    mounted?.unmount()
    const unread = await setup(account())
    expect([unread.button(SIGN_IN), unread.button(SIGN_OUT)]).toEqual([undefined, undefined])
  })
})

it('zeigt Codex als ein Konto nur mit An- und Abmelden, auch wenn eines von Claude daneben steht (mehrere-konten/11)', async () => {
  const codex: AccountView = {
    id: parse(instanceId, 'codex'),
    provider: 'codex',
    name: 'Codex',
    folder: '~/.codex',
    first: true,
    fixed: true,
    startable: true,
    state: { kind: 'signed-out' }
  }
  const { api, wrapper, button, click, login } = await setup(signedIn, { methods: ['subscription'], signOut: true })
  api.emit('accounts.changed', [signedIn, codex])
  await flushPromises()
  const row = wrapper.get('[data-account="codex"]')
  expect(row.get('.account-state').text()).toBe('abgemeldet')
  expect(row.get('.account-detail').text()).toBe('~/.codex')
  expect(row.findAll('button').map((item) => item.attributes('aria-label'))).toEqual(['„Codex“ anmelden …'])
  expect(button('„Claude“ umbenennen')).toBeDefined()
  await click('„Codex“ anmelden …')
  expect(login).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'codex', action: 'sign-in' }))
})
