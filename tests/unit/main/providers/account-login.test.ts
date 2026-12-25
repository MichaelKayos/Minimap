import { describe, expect, it, vi } from 'vitest'
import type { AccountLoginCommands } from '@src/main/ports/account-login'
import { createAccountLogins, type LoginTerminal } from '@src/main/providers'
import type { AccountState } from '@src/shared/accounts/account'
import type { LoginOptions } from '@src/shared/accounts/login'

const command = { file: 'claude', args: ['auth', 'login'], env: {}, startMarker: null }

function setup(options: LoginOptions | undefined = { methods: ['subscription', 'console'], signOut: true }) {
  const steps: string[] = []
  const commands = {
    options: vi.fn(async (): Promise<LoginOptions | undefined> => options),
    command: vi.fn<AccountLoginCommands['command']>(async () => command)
  }
  const running = vi.fn(async (): Promise<number | undefined> => (steps.push('running'), 0))
  const state: { now: AccountState | undefined } = { now: { kind: 'signed-out' } }
  const parts = {
    commandsOf: (id: string) => (id === 'weg' ? undefined : commands),
    running,
    check: vi.fn(async () => {
      steps.push('check')
      state.now = { kind: 'signed-in' }
    }),
    stateOf: () => state.now
  }
  const terminal = {
    wanted: vi.fn(() => true),
    run: vi.fn<LoginTerminal['run']>(async () => (steps.push('run'), true))
  }
  return { logins: createAccountLogins(parts), commands, running, check: parts.check, terminal, steps }
}
const signIn = { id: 'claude:a', action: 'sign-in' } as const
const signOut = { id: 'claude:a', action: 'sign-out' } as const

describe('Anmelden', () => {
  it('startet die gewählte Art und liest den Zustand erst nach dem Ende des Terminals', async () => {
    const { logins, commands, terminal, steps, check, running } = setup()
    const result = await logins.login({ ...signIn, method: 'console' }, terminal)
    expect(result).toEqual({ done: true, state: { kind: 'signed-in' } })
    expect(commands.command).toHaveBeenCalledExactlyOnceWith('claude:a', 'sign-in', 'console')
    expect(terminal.run).toHaveBeenCalledExactlyOnceWith(command)
    expect(steps).toEqual(['run', 'check'])
    expect(check).toHaveBeenCalledExactlyOnceWith('claude:a')
    // Anmelden trifft keine laufende Session.
    expect(running).not.toHaveBeenCalled()
  })

  it('nimmt ohne Angabe das Abo und lehnt eine Art ab, die die CLI nicht anbietet', async () => {
    const { logins, commands, terminal } = setup({ methods: ['subscription'], signOut: true })
    expect(await logins.login({ ...signIn, method: 'console' }, terminal)).toEqual({ reason: 'not-offered' })
    expect(terminal.run).not.toHaveBeenCalled()
    await logins.login(signIn, terminal)
    expect(commands.command).toHaveBeenLastCalledWith('claude:a', 'sign-in', 'subscription')
  })

  it('liest den Zustand auch nach einem Abbruch neu', async () => {
    const { logins, terminal, check } = setup()
    terminal.run.mockResolvedValueOnce(false)
    expect(await logins.login(signIn, terminal)).toMatchObject({ done: false })
    expect(check).toHaveBeenCalledOnce()
  })

  it('öffnet je Konto nur ein Terminal zugleich, auch aus zwei Fenstern', async () => {
    const { logins, terminal } = setup()
    let end!: (done: boolean) => void
    terminal.run.mockReturnValueOnce(new Promise((resolve) => (end = resolve)))
    const open = logins.login(signIn, terminal)
    expect(await logins.login(signOut, terminal)).toEqual({ reason: 'busy' })
    expect(await logins.login({ ...signIn, id: 'claude:b' }, terminal)).toMatchObject({ done: true })
    await vi.waitFor(() => expect(terminal.run).toHaveBeenCalledTimes(2))
    end(true)
    await open
    expect(await logins.login(signOut, terminal)).toMatchObject({ done: true })
  })
})

describe('Abmelden (D9)', () => {
  it('lehnt ab, solange eine Session läuft oder es nicht festzustellen ist', async () => {
    const { logins, running, terminal, check } = setup()
    running.mockResolvedValueOnce(2)
    expect(await logins.login(signOut, terminal)).toEqual({ reason: 'sessions-running', running: 2 })
    running.mockResolvedValueOnce(undefined)
    expect(await logins.login(signOut, terminal)).toEqual({ reason: 'sessions-unknown' })
    running.mockRejectedValueOnce(new Error('kaputt'))
    expect(await logins.login(signOut, terminal)).toEqual({ reason: 'sessions-unknown' })
    expect(terminal.run).not.toHaveBeenCalled()
    expect(check).not.toHaveBeenCalled()
  })

  it('prüft unmittelbar vor dem Start, ohne laufende Session startet der Befehl', async () => {
    const { logins, terminal, steps } = setup()
    expect(await logins.login(signOut, terminal)).toMatchObject({ done: true })
    expect(steps).toEqual(['running', 'run', 'check'])
  })
})

describe('Kein Start', () => {
  it.each([
    ['unbekanntes Konto', { ...signIn, id: 'weg' }, undefined, 'unknown-account'],
    ['ohne `logout`', signOut, { methods: [], signOut: false }, 'not-offered'],
    ['ohne `login`', signIn, { methods: [], signOut: true }, 'not-offered']
  ] as const)('%s', async (_case, request, options, reason) => {
    const { logins, terminal } = setup(options && { ...options, methods: [...options.methods] })
    expect(await logins.login(request, terminal)).toEqual({ reason })
    expect(terminal.run).not.toHaveBeenCalled()
  })

  it('ohne lesbare Hilfe, für ein entferntes Konto, bei gesperrtem Aufruf und ohne Fenster', async () => {
    const { logins, commands, terminal } = setup()
    commands.options.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined)
    expect(await logins.loginOptions('claude:a')).toEqual({ reason: 'unreadable' })
    expect(await logins.login(signIn, terminal)).toEqual({ reason: 'unreadable' })
    commands.options.mockResolvedValue({ methods: ['subscription'], signOut: true })
    commands.command
      .mockResolvedValueOnce({ reason: 'account-missing' })
      .mockResolvedValueOnce({ reason: 'path-unsupported' })
    expect(await logins.login(signIn, terminal)).toEqual({ reason: 'unknown-account' })
    expect(await logins.login(signIn, terminal)).toEqual({ reason: 'failed' })
    terminal.wanted.mockReturnValue(false)
    expect(await logins.login(signIn, terminal)).toEqual({ reason: 'cancelled' })
    expect(terminal.run).not.toHaveBeenCalled()
  })
})
