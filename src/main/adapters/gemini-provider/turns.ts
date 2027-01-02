/**
 * `AgentTurns`-Implementierung für Antigravity (`agy --output-format stream-json --print=<prompt>`).
 * Garantiert genau ein abschließendes Ereignis (`result` oder `failure`) je Turn. Den Aufruf setzt der Startdienst aus
 * dem Weg `antigravity.turn` des Katalogs zusammen (cli-aufrufe/05); hier steht nur, wie `agy` als Prozess läuft.
 */
import { programLaunch } from '../agent-programs/batch-launch'
import { runPrint } from '../platform/claude-print-process'
import * as v from 'valibot'
import { turnInputSchema, type ProviderAuthStatus, type TurnFailureReason } from '../../../shared/agent-provider'
import { antigravityTurnValues } from '../../../shared/cli-calls/antigravity'
import { stopReasonOf, type StartRefusal } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import type { AgentTurns } from '../../ports/agent-provider'
import type { AgentCli, CliCalls } from '../../ports/agent-cli'
import type { PlatformId } from '../../ports/host-platform'
import { composeTurnPrompt, turnRefusal } from '../../../shared/prompts/compose'
import { catalogueTexts, type PromptTextOf } from '../../../shared/prompts/text-of'
import { refusal } from '../turn-events'
import { GeminiTurnOutput } from './turn-output'

export interface GeminiPrintOptions {
  cwd: string
  deadline: number
  signal: AbortSignal
  /** Die ganze Umgebung des Prozesses aus dem vorbereiteten Aufruf (cli-aufrufe/52). */
  env: Readonly<Record<string, string>>
}

export type GeminiPrintRunner = (
  binary: string,
  args: readonly string[],
  options: GeminiPrintOptions,
  onStdout: (chunk: string) => void
) => ReturnType<AgentCli['spawn']>

interface GeminiTurnsDeps {
  /** Der Startdienst über dem Port von `agy` (`agyAgentCli`). */
  calls: Pick<CliCalls, 'start' | 'programs'>
  /** Der Stand der Anmeldung oder der Grund, aus dem ihre Probe nicht lief (`access` in `cli.ts`). */
  access: () => Promise<ProviderAuthStatus | Refused<StartRefusal>>
  now?: (() => number) | undefined
  /** Die Variablen des MCP-Endpunkts, bei jedem Turn neu gefragt (mcp-server/03). */
  environment?: (() => Readonly<Record<string, string>>) | undefined
  /** Die Texte des Katalogs in der Sprache der App (cli-aufrufe/17); ohne sie die englischen Vorgaben. */
  promptText?: PromptTextOf | undefined
}

/**
 * Startet `agy` über den gemeinsamen Läufer (cli-aufrufe/47): ohne stdin; ein `agy.cmd` über sein Ziel (Q30), die
 * Argumente samt Prompt unverändert als Liste.
 */
function agyPrint(platform: PlatformId): GeminiPrintRunner {
  return async (binary, args, options, onStdout) => {
    const launch = programLaunch(binary, args, platform)
    if (!launch) return { reason: 'program-incompatible' }
    return runPrint(launch.file, launch.args, { ...options, windows: platform === 'win32' }, onStdout)
  }
}

/** Der Port `AgentCli` über `agy`: startet den vorbereiteten Aufruf ohne stdin. */
export function agyAgentCli(platform: PlatformId, print: GeminiPrintRunner = agyPrint(platform)): AgentCli {
  return {
    async spawn({ program, args, environment }, { cwd, deadline, signal }, stdout) {
      if (program === undefined) return { reason: 'program-missing' }
      // Hier merkt niemand, dass ein Lauf sich nicht mehr rührt: Ohne Frist hinge er für immer.
      if (deadline === 'none') return { reason: 'unsupported' }
      return print(program, args, { cwd: cwd ?? process.cwd(), deadline, signal, env: environment }, stdout)
    }
  }
}

/** Warum der Stand der Anmeldung keinen Turn erlaubt; `unknown` klärt der Turn selbst. */
function accessFailure(access: ProviderAuthStatus | Refused<StartRefusal>): TurnFailureReason | undefined {
  if (typeof access !== 'string') return stopReasonOf(access.reason)
  if (access === 'unavailable') return 'not-installed'
  return access === 'signed-out' ? access : undefined
}

export function geminiTurns(deps: GeminiTurnsDeps): AgentTurns {
  const { calls } = deps
  const now = deps.now ?? Date.now
  const promptText = deps.promptText ?? catalogueTexts('en')

  return {
    async *startTurn(candidate, signal, mayStart) {
      const read = v.safeParse(turnInputSchema, candidate)
      if (!read.success) {
        yield { kind: 'failure', reason: 'invalid-input' }
        return
      }
      const input = read.output
      if (signal.aborted) {
        yield { kind: 'failure', reason: 'canceled' }
        return
      }
      if (input.deadline <= now()) {
        yield { kind: 'failure', reason: 'timeout' }
        return
      }
      // Vor `started`: Ohne Programm beginnt kein Turn; der Startdienst sucht es beim Start noch einmal.
      const found = await calls.programs.locate('antigravity')
      if ('reason' in found) {
        yield refusal(stopReasonOf(found.reason), signal)
        return
      }
      const refused = accessFailure(await deps.access().catch(() => 'unknown' as const))
      if (refused) {
        yield refusal(refused, signal)
        return
      }
      const prompt = composeTurnPrompt(input.prompt, promptText('turn.decision'), 'argument')
      if ('reason' in prompt) {
        yield refusal(turnRefusal(prompt), signal)
        return
      }
      const values = antigravityTurnValues(input, now())
      const request = {
        values,
        profile: { id: input.capabilityProfile },
        input: prompt,
        ...(deps.environment && { env: deps.environment() })
      }
      yield* new GeminiTurnOutput(input).streamCliTurn(calls, request, signal, mayStart)
    }
  }
}
