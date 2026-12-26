/** Übergibt eine wartende Nachricht vom Handy (`waiting-messages.ts`) an ihren Chat und sagt, was aus ihr wurde. */
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { attachmentsOf, type RemoteAttached } from '../../shared/remote/images'
import type { NativeReason } from '../../shared/sessions/native-reason'
import { startNative, type NativeSessions } from '../sessions'
import type { ContextGate } from '../work-contexts'
import { optionsFor } from './run-options'
import type { NativeItem } from './sources'
import type { StartWaiting, WaitingOutcome } from './waiting-messages'

interface Order {
  sessions: NativeSessions
  prompt: string
  attached: RemoteAttached | undefined
  /** Das Projekt ist offen, der Chat derselbe und das Gerät noch gekoppelt. */
  current: () => boolean
  held: () => Promise<boolean>
  authorized: () => boolean
  /** Ob das Gerät einen beendeten Chat fortsetzen darf. */
  mayStart: () => boolean
  gate: ContextGate | undefined
  promptText: PromptTextOf
}

/** Bei `busy` und `wrong-run` ging nichts hinaus: Der Chat schließt den Lauf noch ab, oder ein anderer begann. */
function outcomeOf(reason: NativeReason): WaitingOutcome {
  if (reason === 'busy' || reason === 'wrong-run') return 'early'
  return reason === 'unclear' ? 'unclear' : 'refused'
}

export function startWaiting(item: NativeItem, order: Order): StartWaiting {
  const { sessions, prompt, attached, current, held, authorized, mayStart, gate, promptText } = order
  return async (commandId, after) => {
    if (!authorized()) return 'revoked'
    if (!current() || (await held())) return 'refused'
    const options = await optionsFor(item, sessions)
    if (!options) return 'refused'
    if (item.snapshot.phase === 'ended') {
      if (after !== undefined || !mayStart()) return 'refused'
      if ('reason' in (await item.resume())) return 'refused'
    }
    const { sessionId, sequence } = item.snapshot
    const started = await startNative(
      item,
      {
        sessionId,
        commandId,
        expectedSequence: sequence,
        options,
        prompt,
        ...attachmentsOf(attached ?? {}),
        ...(after !== undefined && { after: { runId: after, sequence } })
      },
      { gate, current, permission: current, promptText }
    )
    return 'reason' in started ? outcomeOf(started.reason) : 'sent'
  }
}
