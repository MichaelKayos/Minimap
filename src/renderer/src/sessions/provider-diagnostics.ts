import { isClaudeInstance } from '../../../shared/accounts/instance'
import { isCallRefusal } from '../../../shared/cli-calls/types'
import type { Messages } from '../../../shared/i18n'
import type { RuntimeReport } from '../../../shared/sessions/native-runtime'
import type { HostInfo } from '../../../shared/host'
import type { ClaudeStatus } from '../../../shared/claude-check'
import type { ProviderPreferences } from '../../../shared/provider-settings'
import type { NativeConnection } from '../../../shared/sessions/native-provider'
import type { NativeReason } from '../../../shared/sessions/native-values'

const guidance = {
  'not-installed': 'missing',
  'signed-out': 'signInAgain',
  'not-entitled': 'entitlement',
  'wrong-account': 'wrongAccount',
  expired: 'expired',
  revoked: 'signInAgain',
  'rate-limited': 'quota',
  incompatible: 'incompatible',
  'program-incompatible': 'incompatible',
  'unsupported-version': 'incompatible',
  'connection-lost': 'lost',
  offline: 'lost',
  timeout: 'lost',
  unclear: 'uncertain',
  busy: 'uncertain',
  'permission-required': 'permissions',
  'missing-folder': 'checkFolder',
  'session-not-found': 'checkSession',
  'wrong-session': 'checkSession',
  'invalid-result': 'protocol',
  unsupported: 'protocol',
  unavailable: 'retryConnection'
} as const

export function recovery(reason: NativeReason) {
  const known: Partial<Record<NativeReason, (typeof guidance)[keyof typeof guidance]>> = guidance
  return known[reason] ?? 'failed'
}

export function safeVersion(version: string) {
  return /^\d{1,5}(?:\.\d{1,5}){1,3}$/.test(version) ? version : undefined
}

/** Gründe mit demselben Wort bei jedem Anbieter: das Ende der eigenen Schleife und ein Lauf, der nicht begann. */
function sharedHint(t: Messages, reason: NativeReason | undefined) {
  // Die Enden eines Laufs der eigenen Schleife (ollama-integration/06): als Wort (G7, G18, G27).
  if (reason === 'step-limit' || reason === 'context-full' || reason === 'server-crashed')
    return t.nativeChat.runEnds[reason]
  if (isCallRefusal(reason)) return t.failures.refusals[reason]
  return undefined
}

export function failureHint(t: Messages, provider: string | undefined, reason: NativeReason | undefined) {
  const shared = sharedHint(t, reason)
  if (shared) return shared
  const labels = t.sessionDialogs.newSession.native
  const claude = isClaudeInstance(provider)
  if (reason === 'rate-limited') return claude ? labels.claude.quota : labels.quota
  if (reason === 'expired') return claude ? t.nativeChat.claudeExpired : labels.expired
  if (reason === 'signed-out' || reason === 'revoked' || reason === 'not-entitled')
    return claude ? labels.claude.login : t.providerSettings[recovery(reason)]
  if (reason === 'wrong-account') return t.providerSettings.wrongAccount
  if (reason === 'server-conflict') return labels.serverConflict
  if (reason === 'incompatible' || reason === 'unsupported-version' || reason === 'invalid-result')
    return t.providerSettings.protocol
}
export function protocolLabel(report: RuntimeReport) {
  if (report.protocol === 'approval') return 'qualified'
  if (report.protocol === 'read-only') return 'compatible'
  return recovery(report.reason ?? 'incompatible')
}
type Facts = {
  codexRuntime: RuntimeReport
  claudeRuntime: RuntimeReport
  platform: HostInfo['id']
  claude?: ClaudeStatus | undefined
  preferences?: ProviderPreferences | undefined
  cli: 'ready' | 'not-installed' | 'incompatible' | 'unavailable'
  connection?: NativeConnection | undefined
  capabilities?: NativeReason | 'ready' | undefined
  version: string
  duration: number
}

function claudeResult(status: Facts['claude']) {
  if (!status || status.state === 'checking') return 'unchecked'
  if (status.state === 'ok') return 'ready'
  return status.fix.kind === 'install' ? 'not-installed' : 'incompatible'
}

function folderRule(settings: Facts['preferences']) {
  if (!settings) return 'unchecked'
  if (!settings.policy) return 'inherited'
  if (!settings.policy.trusted) return 'permission-required'
  return settings.policy.readOnly ? 'read-only' : 'trusted'
}

/** Positivliste aus bereits geprüften Daten. Keine Rohantwort, keine Modell- oder Instanznamen. */
export function providerReport(facts: Facts) {
  const { connection } = facts
  const chat = !connection ? 'unchecked' : connection.state === 'ready' ? 'ready' : connection.reason
  return {
    codexRuntime: facts.codexRuntime,
    claudeRuntime: facts.claudeRuntime,
    platform: facts.platform,
    elapsedMs: Math.round(facts.duration),
    version: safeVersion(facts.version),
    claude: claudeResult(facts.claude),
    cli: facts.cli,
    chat,
    capabilities: facts.capabilities ?? 'unchecked',
    folder: folderRule(facts.preferences)
  } as const
}
