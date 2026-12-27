import { expect, it, vi } from 'vitest'
import { createAccess, type Authorized, type Registration } from '@src/main/adapters/codex/access'
import { codexCalls } from '@tests/fakes/codex-calls'

const grant = { access: 'access', refresh: 'refresh', identity: 'identity', expires: 1 }
const registered = { host: 'urn:uuid:708435cb-59f9-4c62-9aa3-f98104ac9981', client: 'client', account: 'account' }
function setup(initial: Registration) {
  let stored = initial
  const next = { ...grant, access: 'next', refresh: 'replacement', expires: Date.now() + 3600000 }
  const login = vi.fn(async (_state: Registration, _signal: AbortSignal) => ({ ...registered, grant: next }))
  const renew = vi.fn(async () => next)
  const revoke = vi.fn(async () => true)
  const access = createAccess(
    {
      read: async () => stored,
      write: async (value) => {
        stored = value
      }
    },
    { login, renew, revoke }
  )
  return { access, renew, revoke, login, stored: () => stored }
}

it('übernimmt keinen geerbten API-Schlüssel und startet ohne Abo nicht', async () => {
  const { access, renew } = setup(registered)
  const environment = () => ({ Path: 'bin', OPENAI_API_KEY: 'key', CODEX_API_KEY: 'key' })
  const env = { CODEX_HOME: 'home', ACCESS_TOKEN: 'token' }
  expect(await codexCalls({ environment }).prepare('codex.probe', { values: {}, env })).toMatchObject({
    environment: { Path: 'bin', ...env }
  })
  expect(await access.current()).toEqual({ reason: 'signed-out' })
  expect(renew).not.toHaveBeenCalled()
})

it('erneuert genau einmal und widerruft beim Abmelden den Ersatz', async () => {
  const { access, renew, revoke, stored } = setup({ ...registered, grant })
  const [a, b] = await Promise.all([access.current(), access.current()])
  expect(a).toEqual(b)
  expect(a).toMatchObject({ account: 'account', token: 'next' })
  expect(renew).toHaveBeenCalledOnce()
  expect(stored().grant?.refresh).toBe('replacement')
  expect(await access.signOut()).toEqual({ reason: 'signed-out' })
  expect(revoke).toHaveBeenCalledWith('client', 'replacement')
  expect(stored()).toEqual(registered)
})

it('verwirft eine verspätete Antwort nach Abbruch', async () => {
  const { access, login, stored } = setup(registered)
  let resolve!: (value: Authorized) => void
  const pending = new Promise<Authorized>((done) => {
    resolve = done
  })
  login.mockImplementationOnce(async () => pending)
  const active = access.signIn()
  await vi.waitFor(() => expect(login).toHaveBeenCalled())
  access.cancel()
  resolve({ ...registered, grant })
  expect(await active).toEqual({ reason: 'canceled' })
  expect(stored()).toEqual(registered)
})
