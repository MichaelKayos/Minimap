import type { InferOutput } from 'valibot'
import type { conversation } from '../../../shared/contract/native'
import type { NativeEvent } from '../../../shared/sessions/native-session'

/** Die Tokens des letzten Laufs, ohne Preis (ollama-integration/08, G21). */
export type RunTokens = { inputTokens: number; outputTokens: number }
type Usage = Extract<NativeEvent, { kind: 'usage' }>

export const tokensOf = ({ inputTokens, outputTokens }: Usage): RunTokens => ({ inputTokens, outputTokens })

/** Die zuletzt gemeldeten Tokens aus dem Journal; ohne Meldung keine. */
export function lastTokens(history: InferOutput<typeof conversation>['history']): RunTokens | undefined {
  const last = history.flatMap((turn) => turn.events).findLast((event) => event.kind === 'usage')
  return last && tokensOf(last)
}
