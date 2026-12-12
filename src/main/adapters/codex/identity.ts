import { createHash, createPublicKey, verify } from 'node:crypto'
import * as v from 'valibot'

export const issuer = 'https://auth.openai.com'
export const resource = 'https://api.openai.com/v1'
const nonempty = v.pipe(v.string(), v.nonEmpty())
const headerSchema = v.object({ alg: v.literal('RS256'), kid: nonempty })
const claimsSchema = v.object({
  iss: v.literal(issuer),
  aud: v.union([nonempty, v.array(nonempty)]),
  azp: v.optional(nonempty),
  exp: v.number(),
  nonce: v.optional(nonempty),
  sub: nonempty
})
const keysSchema = v.object({ keys: v.array(v.unknown()) })
const rsa = v.object({ kty: v.literal('RSA'), kid: nonempty, n: nonempty, e: nonempty })
const decode = (part: string): unknown => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))

function signedClaims(token: string, keys: unknown) {
  const [head, body, signature, ...extra] = token.split('.')
  if (!head || !body || !signature || extra.length) return
  const header = v.parse(headerSchema, decode(head))
  const key = v
    .parse(keysSchema, keys)
    .keys.map((k) => v.safeParse(rsa, k))
    .find((k) => k.success && k.output.kid === header.kid)
  if (!key?.success) return
  const publicKey = createPublicKey({ key: key.output, format: 'jwk' })
  if (!verify('RSA-SHA256', Buffer.from(head + '.' + body), publicKey, Buffer.from(signature, 'base64url'))) return
  return v.parse(claimsSchema, decode(body))
}

export function identity(token: string, keys: unknown, client: string, nonce?: string) {
  try {
    const claims = signedClaims(token, keys)
    if (!claims || claims.exp <= Date.now() / 1000) return
    if (nonce !== undefined && claims.nonce !== nonce) return
    const audience = typeof claims.aud === 'string' ? [claims.aud] : claims.aud
    if (!audience.includes(client)) return
    if ((audience.length > 1 || claims.azp !== undefined) && claims.azp !== client) return
    return createHash('sha256')
      .update(JSON.stringify([client, claims.sub]))
      .digest('hex')
  } catch {
    return
  }
}
