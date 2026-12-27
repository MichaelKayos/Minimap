import { generateKeyPairSync, sign } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { planLogin } from '@src/main/adapters/codex/plan-login'
import { identity, issuer } from '@src/main/adapters/codex/identity'
import { callback } from '@src/main/adapters/codex/callback'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const keys = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'key' }] }
function jwt(nonce: string) {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const body =
    part({ alg: 'RS256', kid: 'key' }) +
    '.' +
    part({ iss: issuer, aud: 'client', exp: Date.now() / 1000 + 60, nonce, sub: 'one' })
  return body + '.' + sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')
}
const info = {
  issuer,
  authorization_endpoint: issuer + '/start',
  token_endpoint: issuer + '/token',
  jwks_uri: issuer + '/keys',
  revocation_endpoint: issuer + '/end'
}
afterEach(() => vi.unstubAllGlobals())

it('prüft Signatur, Ziel und Nonce vor Bindung an die Registrierung', () => {
  const token = jwt('nonce')
  expect(identity(token, keys, 'client', 'nonce')).toHaveLength(64)
  expect(identity(token, keys, 'other', 'nonce')).toBeUndefined()
  expect(identity(token, keys, 'client', 'other')).toBeUndefined()
  expect(identity(token.slice(0, -5), keys, 'client', 'nonce')).toBeUndefined()
})

it('beendet den lokalen Rückkanal bei Abbruch', async () => {
  const cancel = new AbortController()
  const result = await callback(
    info.authorization_endpoint,
    { host: 'host' },
    async (address) => {
      const url = new URL(address)
      expect(url.searchParams.get('code_challenge_method')).toBe('S256')
      expect(url.searchParams.get('agent_name_hint')).toBe('Minimap')
      cancel.abort()
    },
    cancel.signal
  )
  expect(result).toEqual({ reason: 'canceled' })
})

it.each([
  ['', 'not-entitled'],
  ['chatgpt.tokens.use.direct', 'wrong-account']
])('verwirft eine ungültige Erneuerung (%s)', async (scope, reason) => {
  const replies = [
    info,
    { access_token: 'access', refresh_token: 'new', scope, id_token: jwt('nonce'), expires_in: 3600 },
    keys,
    info,
    {}
  ]
  const request = vi.fn(async () => Response.json(replies.shift()))
  vi.stubGlobal('fetch', request)
  const result = await planLogin(vi.fn()).renew({
    host: 'host',
    account: scope ? 'another' : (identity(jwt('nonce'), keys, 'client') ?? ''),
    client: 'client',
    grant: { identity: 'id', access: 'old', refresh: 'old', expires: 1 }
  })
  expect(result).toEqual({ reason })
  expect(request).toHaveBeenLastCalledWith(info.revocation_endpoint, expect.objectContaining({ method: 'POST' }))
})
it('meldet den Client erst nach geprüftem Browser-Rückweg und bestätigter Abo-Berechtigung an', async () => {
  const realFetch = fetch
  let nonce = ''
  const request = vi.fn(async (url: string) => {
    if (url === info.token_endpoint)
      return Response.json({
        access_token: 'access',
        refresh_token: 'refresh',
        id_token: jwt(nonce),
        scope: 'openid chatgpt.tokens.use.direct',
        expires_in: 3600
      })
    if (url === info.jwks_uri) return Response.json(keys)
    return Response.json(info)
  })
  vi.stubGlobal('fetch', request)
  const login = planLogin(async (address) => {
    const auth = new URL(address)
    const target = new URL(auth.searchParams.get('redirect_uri') ?? '')
    nonce = auth.searchParams.get('nonce') ?? ''
    target.search = new URLSearchParams({ state: 'invalid', client_id: 'client', code: 'code' }).toString()
    expect((await realFetch(target)).status).toBe(400)
    target.searchParams.set('state', auth.searchParams.get('state') ?? '')
    await realFetch(target)
  })
  const result = await login.login({ host: 'host' }, new AbortController().signal)
  expect(result).toMatchObject({
    client: 'client',
    account: identity(jwt(nonce), keys, 'client'),
    grant: { access: 'access', refresh: 'refresh' }
  })
})
