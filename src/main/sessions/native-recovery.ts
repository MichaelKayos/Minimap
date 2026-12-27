import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import { permittedNativeProfiles, type NativeAnswer, type NativeResume } from '../../shared/sessions/native-provider'
import type { NativeDraft } from '../../shared/contract/native'
import type { NativeReason } from '../../shared/sessions/native-values'
import { grantFor } from '../../shared/sessions/native-grants'
import { lastKnown } from '../../shared/sessions/native-context-usage'

// Eine belegte Ordnerbindung lässt einen neuen Versuch zu, eine bereits versandte Antwort nicht.
export function claimReason(reason: NativeReason): NativeReason {
  return reason === 'busy' ? 'folder-busy' : reason
}

type Active = Extract<NativeSnapshot, { phase: 'active' }>

/**
 * Setzt den Thread über den Anbieter fort, wenn Anbieter und Konto noch passen. `empty`: Minimap kennt keinen Auftrag
 * (cli-aufrufe/58). Ob die Antwort zum Gespräch gehört, prüft `sameThread`.
 */
export async function resumeThread(
  provider: NativeAgentProvider,
  before: NativeSnapshot,
  { cwd, empty }: { cwd: NativeResume['cwd']; empty: boolean },
  emit: (event: NativeEvent) => void
): Promise<NativeReply<NativeSnapshot>> {
  const { providerId, accountId, threadId, sessionId, sequence, lastRun } = before
  if (providerId !== provider.id) return { reason: 'unsupported' }
  const access = await provider.connection()
  if (access.state !== 'ready') return { reason: access.reason }
  if (accountId !== access.accountId) return { reason: 'wrong-account' }
  return provider.resume({ accountId, threadId, sessionId, sequence, lastRun, cwd, ...(empty && { empty }) }, emit)
}

/** `empty`: Ein Gespräch ohne Auftrag darf der Anbieter auf einem neuen Thread fortsetzen (cli-aufrufe/58). */
export function sameThread(before: NativeSnapshot, after: NativeSnapshot, empty = false) {
  return (
    before.sessionId === after.sessionId &&
    before.providerId === after.providerId &&
    before.accountId === after.accountId &&
    (empty || before.threadId === after.threadId) &&
    before.sequence === after.sequence
  )
}

export async function bounded<T>(promise: Promise<T>, waitMs = 2000): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<undefined>((done) => {
        timer = setTimeout(() => done(undefined), waitMs)
      })
    ])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

/** Ein wieder geöffneter Thread allein belegt keinen lebenden Auftrag. */
export async function recoverActive(provider: NativeAgentProvider, before: Active, emit: (event: NativeEvent) => void) {
  const result = await bounded(
    Promise.resolve().then(async () => {
      const access = await provider.connection()
      if (access.state !== 'ready' || access.accountId !== before.accountId) return
      return provider.recover?.(before, emit)
    })
  )
  if (!result || 'reason' in result) return
  const after = result.value
  if (after.phase !== 'active' || !sameThread(before, after) || after.runId !== before.runId) return
  if (after.config.cwd !== before.config.cwd || after.config.profile !== before.config.profile) return
  return { ...after, contextUsage: lastKnown(after.contextUsage) }
}

/** Nach Wiederanbindung gilt der frühere Wert bis zur nächsten Messung nur als zuletzt bekannt. */
export function reattached(after: NativeSnapshot, before: NativeSnapshot): NativeSnapshot {
  return { ...after, contextUsage: lastKnown(before.contextUsage) }
}

export async function startAllowed(
  provider: NativeAgentProvider,
  snapshot: NativeSnapshot,
  options: NativeDraft['options']
): Promise<NativeReply<true>> {
  const access = await provider.connection()
  if (access.state !== 'ready') return { reason: access.reason }
  if (access.accountId !== snapshot.accountId) return { reason: 'wrong-account' }
  const data = await provider.capabilities(snapshot.sessionId)
  if ('reason' in data) return data
  if (options.shell && (options.profile !== 'approval' || data.value.features['command-approval'] !== 'confirmed'))
    return { reason: 'unsupported' }
  if (!permittedNativeProfiles(data.value).includes(options.profile)) return { reason: 'unsupported' }
  const model = data.value.models.find((item) => item.id === options.model)
  if (!model || (options.effort && !model.efforts.includes(options.effort))) return { reason: 'unsupported' }
  return { value: true }
}

export function checkedAnswer(state: NativeSnapshot, input: NativeAnswer): NativeReply<Active['pending'][number]> {
  if (state.phase !== 'active' || input.runId !== state.runId || state.control) return { reason: 'wrong-run' }
  const pending = state.pending.find((item) => item.requestId === input.requestId)
  if (!pending || pending.actionId !== input.actionId || pending.subject !== input.subject)
    return { reason: 'wrong-request' }
  if (pending.deadline !== undefined && pending.deadline <= Date.now()) return { reason: 'expired' }
  if (input.decision === 'reply' && pending.choices && !pending.choices.includes(input.text))
    return { reason: 'invalid-input' }
  if (input.decision === 'approve' && !canGrant(state.config, pending.kind)) return { reason: 'unsupported' }
  // Für die Session nur, was auch einmal erlaubt werden darf und eine Erlaubnis kennt: Befehle bleiben einmalig.
  if (input.decision === 'approve-session' && (!canGrant(state.config, pending.kind) || !grantFor(pending)))
    return { reason: 'unsupported' }
  if (input.decision === 'reply' && pending.kind !== 'question') return { reason: 'unsupported' }
  return { value: pending }
}
// Ein Werkzeug der eigenen Schleife (`tool`, ollama-integration/10, /11) fragt wie eine Dateiänderung.
function canGrant(config: Active['config'], kind: Active['pending'][number]['kind']) {
  if (config.profile !== 'approval') return false
  return kind === 'file' || kind === 'tool' || (kind === 'command' && config.shell === true)
}
