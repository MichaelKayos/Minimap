/**
 * `AgentTurns`-Implementierung für Antigravity (`agy --output-format stream-json --print=<prompt>`).
 * Garantiert genau ein abschließendes Ereignis (`result` oder `failure`) je Turn.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { isRecord } from '../../../shared/util/as-object'
import * as v from 'valibot'
import {
  turnInputSchema,
  type CapabilityProfile,
  type ProviderAuthStatus,
  type TurnEvent,
  type TurnInput
} from '../../../shared/agent-provider'
import type { AgentTurns } from '../../ports/agent-provider'
import { DECISION_JSON, formatTurnPrompt, streamTurnEvents } from '../turn-stream'
import { GeminiTurnOutput, type GeminiPrintOutput } from './turn-output'

export type { GeminiPrintOutput } from './turn-output'

export interface GeminiPrintOptions {
  cwd: string
  deadline: number
  signal: AbortSignal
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
}

const MAX_STDERR_CHARS = 16 * 1024
const KILL_GRACE_MS = 1_500

function modeFlags(profile: CapabilityProfile): readonly string[] {
  if (profile === 'read-only') return ['--mode', 'plan']
  if (profile === 'edit') return ['--mode', 'accept-edits']
  return ['--mode', 'auto']
}

function buildGeminiTurnArgs(input: TurnInput, now: number): string[] {
  const remainingSeconds = Math.max(1, Math.ceil((input.deadline - now) / 1000))
  const prompt = formatTurnPrompt(input.prompt)

  const args: string[] = [
    '--output-format',
    'stream-json',
    '--disable-slash-commands',
    `--json-schema=${DECISION_JSON}`,
    ...modeFlags(input.capabilityProfile),
    '--print-timeout',
    `${remainingSeconds}s`
  ]
  if (input.model) args.push('--model', input.model)
  if (input.effort) args.push('--effort', input.effort)
  if (input.session.kind === 'resume') args.push('--resume', input.session.id)
  // Prompt direkt als Flag-Wert, nie `--print --output-format`.
  args.push(`--print=${prompt}`)
  return args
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

    let child: ChildProcess
    try {
      child = spawn(binary, [...args], {
        cwd: options.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      })
    } catch (error) {
      resolve({ reason: errorCodeOf(error) === 'ENOENT' ? 'not-installed' : 'failed' })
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
      finish({ reason: errorCodeOf(error) === 'ENOENT' ? 'not-installed' : 'failed' })
    })
    child.on('close', (code) => {
      if (canceled) finish({ reason: 'canceled' })
      else if (timedOut) finish({ reason: 'timeout' })
      else finish({ exitCode: code ?? 1, stderr })
    })
  })
}

async function* streamTurn(
  print: GeminiPrintRunner,
  binary: string,
  input: TurnInput,
  args: readonly string[],
  options: GeminiPrintOptions
): AsyncGenerator<TurnEvent> {
  yield* streamTurnEvents(options.signal, async (signal, emit) => {
    const output = new GeminiTurnOutput(input.session, emit)
    const result = await print(binary, args, { ...options, signal }, (chunk) => output.read(chunk))
    return output.end(result)
  })
}

export function geminiTurns(deps: GeminiTurnsDeps): AgentTurns {
  const print = deps.print ?? spawnAgyPrint
  const now = deps.now ?? Date.now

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
      const binary = await deps.findBinary().catch(() => undefined)
      if (!binary) {
        yield { kind: 'failure', reason: 'not-installed' }
        return
      }
      const args = buildGeminiTurnArgs(input, now())
      yield { kind: 'started' }
      yield* streamTurn(print, binary, input, args, {
        cwd: input.cwd,
        deadline: input.deadline,
        signal
      })
    }
  }
}
