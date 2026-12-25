import type { NativeEvent } from '../../../shared/sessions/native-session'
import type { NativeStart } from '../../../shared/sessions/native-provider'
import type { OutputHooks } from './activities'

/** Verbrauch, Kontext und Verdichtung verwenden dieselbe Folgenummer wie die übrigen Ausgaben der Session. */
export function usageEvents(
  session: { state: { sequence: number }; emit: (event: NativeEvent) => void },
  { sessionId, runId }: Pick<NativeStart, 'sessionId' | 'runId'>
): Pick<OutputHooks, 'usage' | 'compacted' | 'consumption'> {
  return {
    usage(usage) {
      const stamped = usage && { ...usage, measuredAt: Date.now() }
      session.emit({ kind: 'context-usage', usage: stamped, runId, sessionId, sequence: ++session.state.sequence })
    },
    compacted() {
      session.emit({ kind: 'compacted', outcome: 'completed', runId, sessionId, sequence: ++session.state.sequence })
    },
    consumption(inputTokens, outputTokens, costUSD, meter) {
      session.emit({
        kind: 'usage',
        meter,
        runId,
        sessionId,
        inputTokens,
        outputTokens,
        ...(costUSD !== undefined && { costUSD }),
        sequence: ++session.state.sequence
      })
    }
  }
}
