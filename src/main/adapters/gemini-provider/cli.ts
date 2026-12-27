/**
 * CLI-Runner für Antigravity (`agy`).
 * Rein passiv: ruft nur lesende Status-/Listen-Befehle auf und wirft keine Ausnahmen nach außen. Die Argumente der
 * Aufrufe des Wegs `antigravity.probe` bereitet der Startdienst vor (cli-aufrufe/52), mit Programm und Umgebung.
 */
import { execFile, type ExecFileException } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import { type AGY_PROBES, agyProbeValues } from '../../../shared/cli-calls/antigravity'
import { refusalFailure } from '../../../shared/cli-calls/refusal'
import type { StartRefusal } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import type { ShellResult } from '../../../shared/sessions/provider-io'
import { isRecord } from '../../../shared/util/as-object'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import type { CliCalls } from '../../ports/agent-cli'
import { programLaunch } from '../agent-programs/batch-launch'

interface GeminiModel {
  id: string
  label: string
}

export type GeminiCliRunOutput =
  | { ok: true; stdout: string; stderr: string; exitCode: number }
  | { ok: false; code?: string; message: string }

/** Die Ablehnung einer Probe, bevor ein Prozess lief, mit ihrem eigenen Grund (cli-aufrufe/53). */
type ProbeRefusal = Refused<StartRefusal>

export interface GeminiCliDeps {
  run?: (
    binary: string,
    args: readonly string[],
    options: GeminiCliRunOptions
  ) => Promise<GeminiCliRunOutput | ProbeRefusal>
}

interface GeminiCli {
  /** Der Stand der Anmeldung oder der Grund, aus dem die Probe gar nicht lief. */
  access(): Promise<ProviderAuthStatus | ProbeRefusal>
  authStatus(): Promise<ProviderAuthStatus>
  listModels(): Promise<GeminiModel[]>
  listConversationsRaw(): Promise<string | undefined>
  probeList(): Promise<ShellResult>
  probeAttach(): Promise<ShellResult>
}

const DEFAULT_TIMEOUT_MS = 10_000
const LIST_TIMEOUT_MS = 15_000
const MODEL_LINE_PATTERN = /^([a-z0-9._-]+)\s{2,}(.+)$/i

export function defaultGeminiDataDir(home = homedir()): string {
  return join(home, '.gemini', 'antigravity-cli')
}

export function stripAnsiAndSpinner(text: string): string {
  const withoutAnsi = stripVTControlCharacters(text)
  return withoutAnsi
    .split('\n')
    .map((line) => {
      const lastCr = line.lastIndexOf('\r')
      return lastCr >= 0 ? line.slice(lastCr + 1) : line
    })
    .join('\n')
}

function parseModelsOutput(stdout: string): GeminiModel[] {
  const cleaned = stripAnsiAndSpinner(stdout)
  const models: GeminiModel[] = []
  for (const rawLine of cleaned.split('\n')) {
    const line = rawLine.trim()
    if (!line) continue
    const match = MODEL_LINE_PATTERN.exec(line)
    if (!match) continue
    const id = match[1]?.trim()
    const label = match[2]?.trim()
    if (id && label) models.push({ id, label })
  }
  return models
}

function errorCodeOf(error: unknown): string | undefined {
  return isRecord(error) && typeof error['code'] === 'string' ? error['code'] : undefined
}

function exitCodeOf(error: unknown): number | undefined {
  return isRecord(error) && typeof error['code'] === 'number' ? error['code'] : undefined
}

function toCliRunError(error: ExecFileException, stdout: string, stderr: string): GeminiCliRunOutput {
  if (error.killed) return { ok: false, code: 'ETIMEDOUT', message: error.message }
  const exitCode = exitCodeOf(error)
  if (exitCode !== undefined) return { ok: true, stdout, stderr, exitCode }
  const code = errorCodeOf(error)
  return { ok: false, ...(code ? { code } : {}), message: error.message }
}

function toCliRunOutput(error: ExecFileException | null, stdout: string, stderr: string): GeminiCliRunOutput {
  return error ? toCliRunError(error, stdout, stderr) : { ok: true, stdout, stderr, exitCode: 0 }
}

interface GeminiCliRunOptions {
  timeoutMs: number
  /** Die ganze Umgebung des Prozesses aus dem vorbereiteten Aufruf. */
  env: Readonly<Record<string, string>>
}

function runAgyCommand(
  binary: string,
  args: readonly string[],
  { timeoutMs, env }: GeminiCliRunOptions
): Promise<GeminiCliRunOutput | ProbeRefusal> {
  // Ein `agy.cmd` startet über sein Ziel (Q30); ohne lesbares Ziel startet nichts.
  const launch = programLaunch(binary, args)
  if (!launch) return Promise.resolve({ reason: 'program-incompatible' })
  return new Promise((resolve) => {
    execFile(
      launch.file,
      launch.args,
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024, env },
      (error, stdout, stderr) => {
        resolve(toCliRunOutput(error, stdout, stderr))
      }
    )
  })
}

export function createGeminiCli(
  { prepare }: Pick<CliCalls, 'prepare'>,
  { run = runAgyCommand }: GeminiCliDeps = {}
): GeminiCli {
  async function exec(probe: keyof typeof AGY_PROBES, timeoutMs: number): Promise<GeminiCliRunOutput | ProbeRefusal> {
    const plan = await prepare('antigravity.probe', { values: agyProbeValues(probe) })
    if ('reason' in plan) return plan
    if (plan.program === undefined) return { reason: 'program-missing' }
    return run(plan.program, plan.args, { timeoutMs, env: plan.environment }).catch(
      (error: unknown): GeminiCliRunOutput => ({
        ok: false,
        message: error instanceof Error ? error.message : String(error)
      })
    )
  }

  async function access(): Promise<ProviderAuthStatus | ProbeRefusal> {
    const result = await exec('auth', DEFAULT_TIMEOUT_MS)
    if ('reason' in result) return result
    if (!result.ok) return result.code === 'ENOENT' ? 'unavailable' : 'unknown'
    if (result.exitCode === 0) return 'signed-in'
    return result.exitCode === 1 ? 'signed-out' : 'unknown'
  }

  return {
    access,

    async authStatus(): Promise<ProviderAuthStatus> {
      const state = await access()
      return typeof state === 'string' ? state : 'unavailable'
    },

    async listModels(): Promise<GeminiModel[]> {
      const result = await exec('models', LIST_TIMEOUT_MS)
      if ('reason' in result || !result.ok || result.exitCode !== 0) return []
      return parseModelsOutput(result.stdout)
    },

    async listConversationsRaw(): Promise<string | undefined> {
      const result = await exec('conversations', LIST_TIMEOUT_MS)
      if ('reason' in result || !result.ok || result.exitCode !== 0) return undefined
      return result.stdout
    },

    async probeList(): Promise<ShellResult> {
      const result = await exec('conversations-probe', DEFAULT_TIMEOUT_MS)
      if ('reason' in result) return { stdout: '', stderr: refusalFailure(result.reason).message, exitCode: 127 }
      if (!result.ok) return { stdout: '', stderr: result.message, exitCode: 1 }
      return { stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode }
    },

    async probeAttach(): Promise<ShellResult> {
      return { stdout: '', stderr: refusalFailure('path-unsupported').message, exitCode: 1 }
    }
  }
}
