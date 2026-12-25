/**
 * Was `claude auth status --json` über die Anmeldung sagt (mehrere-konten/04, D14), rein. Welche Zugangsart gilt (Abo,
 * API-Schlüssel, `apiKeyHelper`, Token, Bedrock, Vertex), ist Minimap gleich: Es zählt nur, ob die CLI angemeldet ist.
 * Gemessen mit Claude Code 2.1.357: `email` und `orgId` nennt sie nur für die eigene Anmeldung, sonst fehlen sie oder
 * sind `null`.
 */
import * as v from 'valibot'

const shape = v.object({
  loggedIn: v.boolean(),
  subscriptionType: v.fallback(v.nullish(v.string()), undefined)
})
const identity = v.object({
  email: v.pipe(v.string(), v.trim(), v.email()),
  orgId: v.pipe(v.string(), v.trim(), v.nonEmpty())
})
export type ClaudeIdentity = v.InferOutput<typeof identity>

/**
 * `invalid`: unlesbar, oder angemeldet mit einem Fehlercode. `identity` fehlt, wenn die CLI das Konto nicht nennt,
 * `subscription` sagt, ob sie ein Abo nennt; davon hängt kein Start ab.
 */
export type ClaudeLogin =
  | { state: 'invalid' | 'signed-out' }
  | { state: 'signed-in'; subscription: boolean; identity?: ClaudeIdentity }

export function claudeLogin(data: unknown, exitCode: number): ClaudeLogin {
  const read = v.safeParse(shape, data)
  if (!read.success) return { state: 'invalid' }
  if (!read.output.loggedIn) return { state: 'signed-out' }
  if (exitCode !== 0) return { state: 'invalid' }
  const known = v.safeParse(identity, data)
  return {
    state: 'signed-in',
    subscription: !!read.output.subscriptionType,
    ...(known.success && { identity: known.output })
  }
}
