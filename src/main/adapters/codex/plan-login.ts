import * as v from 'valibot'
import { setTimeout as delay } from 'node:timers/promises'
import { callback, scope } from './callback'
import { identity, issuer, resource } from './identity'
import type { PlanLogin, Denied, Registration } from './access'

const endpoint = v.pipe(
  v.string(),
  v.url(),
  v.check((value) => new URL(value).origin === issuer)
)
const discovery = v.object({
  issuer: v.literal(issuer),
  authorization_endpoint: endpoint,
  token_endpoint: endpoint,
  jwks_uri: endpoint,
  revocation_endpoint: endpoint
})
const text = v.pipe(v.string(), v.nonEmpty())
const credentials = v.object({
  access_token: text,
  refresh_token: text,
  id_token: v.optional(text),
  scope: v.optional(v.string()),
  expires_in: v.pipe(v.number(), v.minValue(1), v.maxValue(86400))
})
const form = (params: Record<string, string>) => ({ method: 'POST', body: new URLSearchParams(params) })
const signalFor = (signal?: AbortSignal) => AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])])
const offline: Denied = { reason: 'offline' }
type Metadata = v.InferOutput<typeof discovery>

async function metadata(signal?: AbortSignal) {
  const response = await fetch(issuer + '/.well-known/openid-configuration', {
    redirect: 'error',
    signal: signalFor(signal)
  })
  return v.parse(discovery, await response.json())
}

async function revoke(client: string, refresh: string) {
  for (const wait of [0, 500]) {
    if (wait) await delay(wait)
    try {
      const info = await metadata()
      const response = await fetch(info.revocation_endpoint, {
        ...form({ client_id: client, token_type_hint: 'refresh_token', token: refresh }),
        redirect: 'error',
        signal: signalFor()
      })
      if (response.status === 200) return true
      if (response.status < 500) return false
    } catch {
      continue
    }
  }
  return false
}

async function accountOf(info: Metadata, saved: Registration, id: string | undefined, client: string, nonce?: string) {
  if (!id) return nonce ? undefined : saved.account
  const keys = await fetch(info.jwks_uri, { redirect: 'error', signal: signalFor() })
  return identity(id, await keys.json(), client, nonce)
}

async function verifyGrant(
  info: Metadata,
  saved: Registration,
  client: string,
  data: v.InferOutput<typeof credentials>,
  nonce?: string
) {
  const account = await accountOf(info, saved, data.id_token, client, nonce)
  if (!account) return { reason: 'invalid-result' } as const
  if (saved.account && saved.account !== account) return { reason: 'wrong-account' } as const
  const granted = data.scope ?? (nonce ? '' : scope)
  if (!granted.split(/\s+/).includes(scope)) return { reason: 'not-entitled' } as const
  const id = data.id_token ?? saved.grant?.identity
  if (!id) return { reason: 'invalid-result' } as const
  return {
    host: saved.host,
    client,
    account,
    grant: {
      access: data.access_token,
      refresh: data.refresh_token,
      identity: id,
      expires: Date.now() + 1000 * data.expires_in
    }
  }
}

async function exchange(
  info: Metadata,
  saved: Registration,
  client: string,
  fields: Record<string, string>,
  nonce?: string,
  signal?: AbortSignal
) {
  const response = await fetch(info.token_endpoint, {
    ...form({ ...fields, client_id: client, resource }),
    redirect: 'error',
    signal: signalFor(signal)
  })
  if (!response.ok)
    return { reason: response.status === 400 || response.status === 401 ? 'revoked' : 'offline' } as const
  const data = v.parse(credentials, await response.json())
  const result = await verifyGrant(info, saved, client, data, nonce).catch(() => offline)
  if ('reason' in result) await revoke(client, data.refresh_token)
  return result
}

export function planLogin(open: (url: string) => Promise<void>): PlanLogin {
  return {
    revoke,
    async login(saved, signal) {
      try {
        const info = await metadata(signal)
        const result = await callback(info.authorization_endpoint, saved, open, signal)
        if ('reason' in result) return result
        const { client, nonce, code, redirect, verifier } = result
        return await exchange(
          info,
          saved,
          client,
          { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect },
          nonce,
          signal
        )
      } catch {
        return signal.aborted ? { reason: 'canceled' } : offline
      }
    },
    async renew(saved) {
      try {
        const result = await exchange(await metadata(), saved, saved.client, {
          grant_type: 'refresh_token',
          refresh_token: saved.grant.refresh
        })
        return result.reason ? { reason: result.reason } : result.grant
      } catch {
        return offline
      }
    }
  }
}
