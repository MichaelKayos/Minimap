import * as v from 'valibot'
import { isSafeRefName } from '../git/ref-name'

/** Je Aufruf genau ein Ziel. Keine Optionen, freien Adressen oder zusätzlichen CLI-Argumente vom Fenster. */
const identifier = v.pipe(v.string(), v.regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/))
export const cloudAction = v.variant('kind', [
  v.strictObject({
    kind: v.literal('codex-start'),
    environment: identifier,
    branch: v.pipe(v.string(), v.maxLength(255), v.check(isSafeRefName))
  }),
  v.strictObject({ kind: v.literal('codex-status'), task: identifier }),
  v.strictObject({ kind: v.literal('codex-diff'), task: identifier }),
  v.strictObject({ kind: v.literal('claude-start') }),
  v.strictObject({
    kind: v.literal('claude-attach'),
    url: v.pipe(v.string(), v.regex(/^(?:https:\/\/claude\.ai\/code\/)?(?:session|cse)_[a-zA-Z0-9_-]{1,160}$/))
  })
])
export type CloudAction = v.InferOutput<typeof cloudAction>

/** Claude deutet eine Kennung oder Adresse hinter --cloud als Verbindung, ein führendes Minus als Option. */
export function isCloudRequest(instanceId: string, prompt: string, cloud: CloudAction): boolean {
  if (!v.is(cloudAction, cloud) || instanceId !== cloud.kind.split('-')[0]) return false
  if (cloud.kind !== 'claude-start' && cloud.kind !== 'codex-start') return prompt === ''
  const text = prompt.trim()
  if (!text || prompt.length > 12000 || /[\p{Cc}]/u.test(prompt.replace(/[\t\r\n]/g, ''))) return false
  return cloud.kind === 'codex-start' || !/^(?:-|session_|cse_|(?:https?:\/\/)?claude\.ai\/code\/)/i.test(text)
}
