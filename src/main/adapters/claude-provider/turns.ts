import * as v from 'valibot'
import { turnInputSchema, type TurnInput } from '../../../shared/agent-provider'
import { claudeTurnCall } from '../../../shared/cli-calls/claude-runs'
import { inboxServerEntry } from '../../../shared/mcp/inbox-server'
import type { AgentTurns } from '../../ports/agent-provider'
import type { CliCalls } from '../../ports/agent-cli'
import { ClaudeTurnOutput } from './turn-output'
import { composeTurnPrompt, turnRefusal } from '../../../shared/prompts/compose'
import { catalogueTexts, type PromptTextOf } from '../../../shared/prompts/text-of'
import { loginStop } from '../claude-native/access'
import { refusal } from '../turn-events'
import type { ClaudeTurnSettings } from './turn-settings'

type Calls = Pick<CliCalls, 'start'> & Partial<Pick<CliCalls, 'admit'>>
/**
 * Die geprüfte Eingabe und der Text für stdin aus dem Prompt-Modul (cli-aufrufe/17); sonst der Grund: `too-large` über
 * der Grenze des Turns (P6), jeder andere als `invalid-input`.
 */
function checkedTurn(candidate: TurnInput, promptText: PromptTextOf) {
  const read = v.safeParse(turnInputSchema, candidate)
  if (!read.success || !v.is(v.pipe(v.string(), v.uuid()), candidate.session?.id)) return 'invalid-input' as const
  const composed = composeTurnPrompt(read.output.prompt, promptText('turn.decision'), 'stdin-text')
  return 'reason' in composed ? turnRefusal(composed) : { input: read.output, composed }
}

export function claudeTurns(
  calls: Calls,
  policy: ClaudeTurnSettings,
  promptText: PromptTextOf = catalogueTexts('en')
): AgentTurns {
  return {
    async *startTurn(candidate, signal, mayStart) {
      const checked = checkedTurn(candidate, promptText)
      if (typeof checked === 'string') {
        yield { kind: 'failure', reason: checked }
        return
      }
      const { input, composed } = checked
      const { cwd, deadline } = input
      const program = input.managedMcp ? await policy.managedMcpCommand?.().catch(() => undefined) : undefined
      const inbox = program ? inboxServerEntry(program, cwd) : undefined
      if (
        input.managedMcp &&
        (!inbox ||
          input.session.kind !== 'new' ||
          [cwd, inbox.command].some((path) => path.includes('${') || path.includes('\0')))
      ) {
        yield refusal('invalid-input', signal)
        return
      }
      if (!(await policy.available().catch(() => false))) {
        yield refusal('permission-required', signal)
        return
      }
      const stop = await loginStop(calls, { cwd, deadline, signal })
      if (stop) {
        yield refusal(stop, signal)
        return
      }
      const permissions = input.capabilityProfile === 'full' ? await policy.permissions().catch(() => undefined) : {}
      if (!permissions) {
        yield refusal('permission-required', signal)
        return
      }
      const hooks = input.capabilityProfile === 'workspace' ? await policy.hooksFolders?.(cwd) : undefined
      // Autopilot, Inbox und Antwort nur lesend: ein Weg, verschieden nur in den Werten je Aufruf (Q6).
      const { values, profile, env } = claudeTurnCall(input, permissions, composed.schema, inbox, hooks)
      const request = { values, profile, input: { kind: composed.kind, value: composed.value }, ...(env && { env }) }
      yield* new ClaudeTurnOutput(input).streamCliTurn(calls, request, signal, mayStart)
    }
  }
}
