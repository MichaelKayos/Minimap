/**
 * CLI-Runner für Antigravity (`agy`).
 * Rein passiv: ruft nur lesende Status-/Listen-Befehle auf und wirft keine Ausnahmen nach außen. Die Argumente der
 * Proben kommen aus dem Weg `antigravity.probe` des Katalogs (cli-aufrufe/05); das Programm aus der einen
 * Programmsuche (`findBinary`, cli-aufrufe/07).
 */
import { execFile, type ExecFileException } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import { AGY_PROBES, agyProbeValues } from '../../../shared/cli-calls/antigravity'
import { composeCall } from '../../../shared/cli-calls/compose'
import type { PathOverrides, StoredOverrides } from '../../../shared/cli-calls/types'
import type { ShellResult } from '../../../shared/sessions/provider-io'
import { isRecord } from '../../../shared/util/as-object'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import { programLaunch } from '../agent-programs/batch-launch'

interface GeminiModel {
  id: string
  label: string
}

export type GeminiCliRunOutput =
  | { ok: true; stdout: string; stderr: string; exitCode: number }
  | { ok: false; code?: string; message: string }

export interface GeminiCliDeps {
  /** Das Programm aus der Programmsuche (`LocateProgram`, cli-aufrufe/07); `undefined`: nicht gefunden. */
  findBinary: () => Promise<string | undefined>
  run?: (binary: string, args: readonly string[], options?: { timeoutMs?: number }) => Promise<GeminiCliRunOutput>
  dataDir?: () => string
  homeDir?: () => string
  /**
   * Die gespeicherten Abweichungen je Weg (cli-aufrufe/08), je Start gefragt: die Proben nehmen die von
   * `antigravity.probe`, Turns und Terminal die ihres Wegs.
   */
  stored?: StoredOverrides | undefined
}

interface GeminiCli {
  resolveBinary(): Promise<string | undefined>
  authStatus(): Promise<ProviderAuthStatus>
  listModels(): Promise<GeminiModel[]>
  version(): Promise<string | undefined>
  listConversationsRaw(): Promise<string | undefined>
  probeList(): Promise<ShellResult>
  probeAttach(): Promise<ShellResult>
  /** `agy --help` (Q9), je Programm und Version einmal gefragt; `undefined`: keine lesbare Hilfe, nicht prüfbar. */
  help(): Promise<string | undefined>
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

export function parseModelsOutput(stdout: string): GeminiModel[] {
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

/** Die Argumente einer Probe, wie der Katalog sie mit den gespeicherten Abweichungen zusammensetzt (Vorschau = Start). */
function probeArgs(probe: keyof typeof AGY_PROBES, overrides: PathOverrides): readonly string[] | undefined {
  const plan = composeCall('antigravity.probe', overrides, { values: agyProbeValues(probe) })
  return 'reason' in plan ? undefined : plan.args
}

function runAgyCommand(
  binary: string,
  args: readonly string[],
  options: { timeoutMs?: number } = {}
): Promise<GeminiCliRunOutput> {
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  // Ein `agy.cmd` startet über sein Ziel (Q30); ohne lesbares Ziel startet nichts.
  const launch = programLaunch(binary, args)
  if (!launch) return Promise.resolve({ ok: false, code: 'EINVAL', message: 'agy call could not be started' })
  return new Promise((resolve) => {
    execFile(
      launch.file,
      launch.args,
      { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout, stderr) => {
        resolve(toCliRunOutput(error, stdout, stderr))
      }
    )
  })
}

export function createGeminiCli(deps: GeminiCliDeps): GeminiCli {
  const resolveBinary = deps.findBinary
  const run = deps.run ?? runAgyCommand

  async function exec(probe: keyof typeof AGY_PROBES, timeoutMs: number): Promise<GeminiCliRunOutput | undefined> {
    const binary = await resolveBinary().catch(() => undefined)
    const args = probeArgs(probe, deps.stored?.('antigravity.probe') ?? {})
    if (!binary || !args) return undefined
    return run(binary, args, { timeoutMs }).catch((error: unknown): GeminiCliRunOutput => ({
      ok: false,
      message: error instanceof Error ? error.message : String(error)
    }))
  }

  async function version(): Promise<string | undefined> {
    const result = await exec('version', DEFAULT_TIMEOUT_MS)
    if (!result || !result.ok || result.exitCode !== 0) return undefined
    const trimmed = stripAnsiAndSpinner(result.stdout).trim()
    return trimmed || undefined
  }

  async function readHelp(): Promise<string | undefined> {
    const result = await exec('help', DEFAULT_TIMEOUT_MS)
    if (!result?.ok || result.exitCode !== 0) return undefined
    return stripAnsiAndSpinner(result.stdout).trim() || undefined
  }

  /** Das Ergebnis der Probe `--help` je Programm und Version, solange die App läuft. */
  const helps = new Map<string, Promise<string | undefined>>()

  return {
    resolveBinary: () => resolveBinary().catch(() => undefined),
    async authStatus(): Promise<ProviderAuthStatus> {
      const result = await exec('auth', DEFAULT_TIMEOUT_MS)
      if (!result) return 'unavailable'
      if (!result.ok) return result.code === 'ENOENT' ? 'unavailable' : 'unknown'
      if (result.exitCode === 0) return 'signed-in'
      if (result.exitCode === 1) return 'signed-out'
      return 'unknown'
    },

    async listModels(): Promise<GeminiModel[]> {
      const result = await exec('models', LIST_TIMEOUT_MS)
      if (!result || !result.ok || result.exitCode !== 0) return []
      return parseModelsOutput(result.stdout)
    },

    version,

    async help(): Promise<string | undefined> {
      const binary = await resolveBinary().catch(() => undefined)
      if (!binary) return undefined
      const key = binary + '\n' + ((await version()) ?? '')
      const known = helps.get(key) ?? readHelp()
      helps.set(key, known)
      // Keine lesbare Hilfe (etwa eine Zeitüberschreitung) wird beim nächsten Mal neu gefragt.
      const help = await known
      if (help === undefined) helps.delete(key)
      return help
    },

    async listConversationsRaw(): Promise<string | undefined> {
      const result = await exec('conversations', LIST_TIMEOUT_MS)
      if (!result || !result.ok || result.exitCode !== 0) return undefined
      return result.stdout
    },

    async probeList(): Promise<ShellResult> {
      const result = await exec('conversations-probe', DEFAULT_TIMEOUT_MS)
      if (!result) return { stdout: '', stderr: 'agy not found', exitCode: 127 }
      if (!result.ok) return { stdout: '', stderr: result.message, exitCode: 1 }
      return { stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode }
    },

    async probeAttach(): Promise<ShellResult> {
      return { stdout: '', stderr: 'attach is not supported by agy', exitCode: 1 }
    }
  }
}
