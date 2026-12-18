import * as v from 'valibot'
import { nativeReason } from './native-values'

// Nur Versionsnummer und nachgewiesene Protokollstufe. Keine Pfade oder CLI-Rohausgaben.
export const runtimeReport = v.strictObject({
  version: v.nullable(v.pipe(v.string(), v.regex(/^\d{1,5}\.\d{1,5}\.\d{1,5}$/))),
  protocol: v.picklist(['approval', 'read-only', 'blocked']),
  reason: v.nullable(nativeReason)
})
export type RuntimeReport = v.InferOutput<typeof runtimeReport>
export function blockedRuntime(reason: RuntimeReport['reason'], version: string | null = null): RuntimeReport {
  return { version, protocol: 'blocked', reason }
}
