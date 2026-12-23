/**
 * `AgentTurns`-Implementierung für Antigravity (`agy --output-format stream-json --print=<prompt>`).
 * Garantiert genau ein abschließendes Ereignis (`result` oder `failure`) je Turn. Den Aufruf setzt der Startdienst aus
 * dem Weg `antigravity.turn` des Katalogs zusammen (cli-aufrufe/05); hier steht nur, wie `agy` als Prozess läuft.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { isRecord } from '../../../shared/util/as-object'
import { programLaunch } from '../agent-programs/batch-launch'
import * as v from 'valibot'
import {
  callRefusalReason,
  turnInputSchema,
  type ProviderAuthStatus,
  type TurnEvent,
  type TurnInput
} from '../../../shared/agent-provider'
import { antigravityTurnValues } from '../../../shared/cli-calls/antigravity'
import {
  isCliCallRefusal,
  type CallRequest,
  type CliCallReason,
  type PathOverrides
} from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import type { AgentTurns } from '../../ports/agent-provider'
import type { AgentCli, AgentCliOptions, CliCalls } from '../../ports/agent-cli'
import type { ClaudePrintResult } from '../../ports/claude-cli'
import { composeTurnPrompt, defaultPromptText, turnRefusal, type PromptText } from '../../../shared/prompts/compose'
import { streamTurnEvents } from '../turn-stream'
import { GeminiTurnOutput, type GeminiPrintOutput } from './turn-output'

export type { GeminiPrintOutput } from './turn-output'

export interface GeminiPrintOptions {
  cwd: string
  deadline: number
  signal: AbortSignal
  /** Kommt zu den geerbten Variablen dazu: die des MCP-Endpunkts (mcp-server/03, Q9). */
  env?: Readonly<Record<string, string>> | undefined
}

export type GeminiPrintRunner = (
  binary: string,
  args: readonly string[],
  options: GeminiPrintOptions,
  onStdout: (chunk: string) => void
) => Promise<GeminiPrintOutput>

interface GeminiTurnsDeps {
  findBinary: () => Promise<string | undefined>
  authStatus: () => Promise<ProviderAuthStatus>
  print?: GeminiPrintRunner | undefined
  now?: (() => number) | undefined
  /** Die Variablen des MCP-Endpunkts, bei jedem Turn neu gefragt (mcp-server/03). */
  environment?: (() => Readonly<Record<string, string>>) | undefined
  /** Die Texte des Katalogs in der Sprache der App (cli-aufrufe/17); ohne sie die englischen Vorgaben. */
  promptText?: PromptText | undefined
  /** Der Startdienst über einem Port (`createCliCalls`); der Zusammenbau gibt ihn (cli-aufrufe/05). */
  launch: (cli: AgentCli) => CliCalls
  /** Abweichungen des Wegs `antigravity.turn`; gespeichert kommen sie mit cli-aufrufe/08. */
  overrides?: (() => PathOverrides) | undefined
  /** Die Hilfe von `agy` (Probe `--help`, Q9); `undefined`: nicht prüfbar. Nur gefragt, wenn Zusatzargumente da sind. */
  help?: (() => Promise<string | undefined>) | undefined
}

const MAX_STDERR_CHARS = 16 * 1024
const KILL_GRACE_MS = 1_500

/** Der Port `AgentCli` über `agy`: sucht das Programm je Start und startet den fertigen Aufruf ohne stdin. */
function agyAgentCli(findBinary: () => Promise<string | undefined>, print: GeminiPrintRunner): AgentCli {
  return {
    async spawn({ args, env }, { cwd, deadline, signal }, stdout) {
      const binary = await findBinary().catch(() => undefined)
      if (!binary) return { reason: 'not-installed' }
      const variables = Object.keys(env).length > 0 ? { env } : {}
      return print(binary, args, { cwd: cwd ?? process.cwd(), deadline, signal, ...variables }, stdout)
    }
  }
}

/** Ein Grund des Startdiensts (etwa `flag-unknown`) startet nichts und endet als `failed`. */
function printOutput(result: ClaudePrintResult | Refused<CliCallReason>): GeminiPrintOutput {
  if (!('reason' in result)) return result
  const { reason } = result
  return reason === 'not-installed' || reason === 'timeout' || reason === 'canceled' ? { reason } : { reason: 'failed' }
}

function errorCodeOf(error: unknown): string | undefined {
  return isRecord(error) && typeof error['code'] === 'string' ? error['code'] : undefined
}

function terminateChild(child: ChildProcess): NodeJS.Timeout {
  try {
    child.kill('SIGTERM')
  } catch {
    // Kindprozess bereits beendet.
  }
  const force = setTimeout(() => {
    try {
      child.kill('SIGKILL')
    } catch {
      // Kindprozess bereits beendet.
    }
  }, KILL_GRACE_MS)
  force.unref()
  return force
}

type StartFailure = { reason: 'not-installed' | 'failed' }

/** Der Grund eines Startfehlers: fehlt das Programm, ist es nicht installiert. */
function startFailure(error: unknown): StartFailure {
  return { reason: errorCodeOf(error) === 'ENOENT' ? 'not-installed' : 'failed' }
}

/** Startet `agy`; ein `agy.cmd` über sein Ziel (Q30), die Argumente samt Prompt unverändert als Liste. */
function startAgy(binary: string, args: readonly string[], options: GeminiPrintOptions): ChildProcess | StartFailure {
  const launch = programLaunch(binary, args)
  if (!launch) return { reason: 'failed' }
  try {
    return spawn(launch.file, launch.args, {
      cwd: options.cwd,
      ...(options.env && { env: { ...process.env, ...options.env } }),
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    })
  } catch (error) {
    return startFailure(error)
  }
}

function spawnAgyPrint(
  binary: string,
  args: readonly string[],
  options: GeminiPrintOptions,
  onStdout: (chunk: string) => void
): Promise<GeminiPrintOutput> {
  if (options.signal.aborted) return Promise.resolve({ reason: 'canceled' })
  const remainingMs = options.deadline - Date.now()
  if (remainingMs <= 0) return Promise.resolve({ reason: 'timeout' })

  return new Promise((resolve) => {
    let settled = false
    let canceled = false
    let timedOut = false
    let stderr = ''
    let forceKill: NodeJS.Timeout | undefined

    const finish = (result: GeminiPrintOutput) => {
      if (settled) return
      settled = true
      clearTimeout(deadlineTimer)
      if (forceKill) clearTimeout(forceKill)
      options.signal.removeEventListener('abort', onAbort)
      resolve(result)
    }

    const child = startAgy(binary, args, options)
    if ('reason' in child) {
      resolve(child)
      return
    }

    const onAbort = () => {
      canceled = true
      forceKill ??= terminateChild(child)
    }
    const deadlineTimer = setTimeout(() => {
      timedOut = true
      forceKill ??= terminateChild(child)
    }, remainingMs)
    deadlineTimer.unref()
    options.signal.addEventListener('abort', onAbort, { once: true })

    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => onStdout(chunk))
    child.stderr?.setEncoding('utf8')
    child.stderr?.on('data', (chunk: string) => {
      stderr = (stderr + chunk).slice(-MAX_STDERR_CHARS)
    })

    child.on('error', (error) => {
      finish(startFailure(error))
    })
    child.on('close', (code) => {
      if (canceled) finish({ reason: 'canceled' })
      else if (timedOut) finish({ reason: 'timeout' })
      else finish({ exitCode: code ?? 1, stderr })
    })
  })
}

async function* streamTurn(
  calls: CliCalls,
  input: TurnInput,
  request: CallRequest,
  options: AgentCliOptions
): AsyncGenerator<TurnEvent> {
  yield* streamTurnEvents(options.signal, async (signal, emit) => {
    const output = new GeminiTurnOutput(input.session, emit)
    const result = await calls.start('antigravity.turn', request, { ...options, signal }, (chunk) => output.read(chunk))
    // Ein Grund des Startdiensts (cli-aufrufe/08) hält den Turn an und steht als Wort am Lauf.
    if (isCliCallRefusal(result)) return { kind: 'failure', reason: callRefusalReason(result.reason) }
    return output.end(printOutput(result))
  })
}

/** Die Hilfe wird nur gebraucht, wenn Zusatzargumente gegen sie zu prüfen sind. */
async function turnRequest(deps: GeminiTurnsDeps, request: CallRequest): Promise<CallRequest> {
  const overrides = deps.overrides?.() ?? {}
  if (!overrides.extra?.length) return { ...request, overrides }
  const help = await deps.help?.().catch(() => undefined)
  return { ...request, overrides, ...(help !== undefined && { help }) }
}

export function geminiTurns(deps: GeminiTurnsDeps): AgentTurns {
  const calls = deps.launch(agyAgentCli(deps.findBinary, deps.print ?? spawnAgyPrint))
  const now = deps.now ?? Date.now
  const promptText = deps.promptText ?? defaultPromptText

  return {
    async *startTurn(candidate, signal) {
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
      const auth = await deps.authStatus().catch(() => 'unknown' as const)
      if (auth === 'unavailable') {
        yield { kind: 'failure', reason: 'not-installed' }
        return
      }
      if (auth === 'signed-out') {
        yield { kind: 'failure', reason: 'signed-out' }
        return
      }
      // Vor `started`: Ohne Programm beginnt kein Turn; der Port sucht es beim Start noch einmal.
      if (!(await deps.findBinary().catch(() => undefined))) {
        yield { kind: 'failure', reason: 'not-installed' }
        return
      }
      const prompt = composeTurnPrompt(input.prompt, promptText('turn.decision'), 'argument')
      if ('reason' in prompt) {
        yield { kind: 'failure', reason: turnRefusal(prompt) }
        return
      }
      const values = antigravityTurnValues(input, now())
      const request = await turnRequest(deps, {
        values,
        profile: { id: input.capabilityProfile },
        input: prompt,
        ...(deps.environment && { env: deps.environment() })
      })
      yield { kind: 'started' }
      yield* streamTurn(calls, input, request, { cwd: input.cwd, deadline: input.deadline, signal })
    }
  }
}
