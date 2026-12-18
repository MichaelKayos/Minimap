import { createServer } from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import { resource } from './identity'
import type { Registration, Denied } from './access'

const random = () => randomBytes(32).toString('base64url')
const initial = 'dynamic_agent_client'
export const scope = 'chatgpt.tokens.use.direct'
type Callback = { client: string; code: string; verifier: string; nonce: string; redirect: string } | Denied

function authorize(
  endpoint: string,
  saved: Registration,
  state: string,
  nonce: string,
  verifier: string,
  redirect: string
) {
  const url = new URL(endpoint)
  const fields = new URLSearchParams({
    client_id: saved.client ?? initial,
    ext_agent_host_id: saved.host,
    response_type: 'code',
    redirect_uri: redirect,
    resource,
    state,
    nonce,
    scope: 'openid profile email offline_access resource.invoke ' + scope,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url')
  })
  if (!saved.client) fields.set('agent_name_hint', 'Minimap')
  if (saved.grant) fields.set('id_token_hint', saved.grant.identity)
  url.search = fields.toString()
  return url.href
}

function registration(fields: URLSearchParams, known?: string): Denied | { client: string; code: string } {
  const client = fields.get('client_id') ?? known
  if (fields.has('error')) return { reason: 'canceled' } as const
  const code = fields.get('code')
  if (!client || client === initial || !code) return { reason: 'invalid-result' } as const
  if (known && known !== client) return { reason: 'wrong-account' } as const
  return { client, code }
}

export function callback(
  endpoint: string,
  saved: Registration,
  open: (url: string) => Promise<void>,
  signal: AbortSignal
): Promise<Callback> {
  const state = random(),
    nonce = random(),
    verifier = random()
  return new Promise((resolve) => {
    let redirect = ''
    const server = createServer((req, res) => {
      const url = URL.parse(req.url ?? '', 'http://127.0.0.1')
      if (req.method !== 'GET' || url?.pathname !== '/auth/callback' || url.searchParams.get('state') !== state) {
        res.writeHead(400).end()
        return
      }
      res
        .writeHead(200, { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'text/plain' })
        .end('Minimap')
      const result = registration(url.searchParams, saved.client)
      finish('reason' in result ? result : { ...result, redirect, verifier, nonce })
    })
    const cancel = () => finish({ reason: 'canceled' })
    const timer = setTimeout(() => finish({ reason: 'timeout' }), 420000)
    let done = false
    function finish(result: Callback) {
      if (done) return
      done = true
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      server.close()
      server.closeAllConnections()
      resolve(result)
    }
    signal.addEventListener('abort', cancel, { once: true })
    if (signal.aborted) return cancel()
    server.once('error', () => finish({ reason: 'failed' }))
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') return finish({ reason: 'failed' })
      redirect = 'http://127.0.0.1:' + address.port + '/auth/callback'
      void open(authorize(endpoint, saved, state, nonce, verifier, redirect)).catch(() => finish({ reason: 'failed' }))
    })
  })
}
