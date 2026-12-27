/**
 * Die Argumente von `claude --bg` (`claude.background`) zu den Eingaben eines Starts, wie der Startdienst sie ohne
 * Abweichungen zusammensetzt; leer, wenn er ablehnt. Ohne Wahl fehlt der Schalter (`backgroundStartCall`).
 */
import { backgroundStartCall } from '@src/shared/cli-calls/claude-runs'
import { composeCall } from '@src/shared/cli-calls/compose'
import type { StartInput } from '@src/shared/sessions/provider-io'

export function backgroundArgs(input: StartInput): string[] {
  const call = backgroundStartCall(input)
  const plan = 'reason' in call ? call : composeCall('claude.background', {}, call)
  return 'reason' in plan ? [] : [...plan.args]
}
