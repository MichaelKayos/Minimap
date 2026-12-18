/**
 * CLI-Runner und Binary-Suche für Antigravity (`agy`).
 * Rein passiv: ruft nur lesende Status-/Listen-Befehle auf und wirft keine Ausnahmen nach außen.
 */
import { execFile, type ExecFileException } from 'node:child_process'
import { constants } from 'node:fs'
import { access } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { ProviderAuthStatus } from '../../../shared/agent-provider'
import type { ShellResult } from '../../../shared/sessions/provider-io'
import { isRecord } from '../../../shared/util/as-object'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'
import type { HostPlatform, PlatformId } from '../../ports/host-platform'

interface GeminiModel {
  id: string
  label: string
}

export type GeminiCliRunOutput =
  | { ok: true; stdout: string; stderr: string; exitCode: number }
  | { ok: false; code?: string; message: string }

export interface GeminiCliDeps {
  findBinary?: () => Promise<string | undefined>
  run?: (binary: string, args: readonly string[], options?: { timeoutMs?: number }) => Promise<GeminiCliRunOutput>
  dataDir?: () => string
  homeDir?: () => string
}

interface GeminiCli {
  resolveBinary(): Promise<string | undefined>
  authStatus(): Promise<ProviderAuthStatus>
  listModels(): Promise<GeminiModel[]>
  version(): Promise<string | undefined>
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

async function isExecutableFile(filePath: string, platformId: PlatformId): Promise<boolean> {
  try {
    await access(filePath, platformId === 'win32' ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}

function binaryCandidates(platformId: PlatformId, pathEnv: string | undefined, home: string): string[] {
  const separator = platformId === 'win32' ? ';' : ':'
  const pathDirs = (pathEnv ?? '')
    .split(separator)
    .map((entry) => entry.trim())
    .filter(Boolean)
  const extraDirs =
    platformId === 'win32'
      ? [join(home, '.gemini', 'antigravity-cli', 'bin')]
      : [join(home, '.gemini', 'antigravity-cli', 'bin'), '/opt/homebrew/bin']
  const dirs = [...new Set([...pathDirs, ...extraDirs])]
  const names = platformId === 'win32' ? ['agy.exe', 'agy.cmd'] : ['agy']
  return dirs.flatMap((dir) => names.map((name) => join(dir, name)))
}

export async function findAgyBinary(
  platform: Pick<HostPlatform, 'id' | 'shellVariables'>,
  home = homedir()
): Promise<string | undefined> {
  let pathEnv: string | undefined
  try {
    const vars = await platform.shellVariables(['PATH'])
    pathEnv = vars.PATH
  } catch {
    pathEnv = undefined
  }
  for (const candidate of binaryCandidates(platform.id, pathEnv, home)) {
    if (await isExecutableFile(candidate, platform.id)) return candidate
  }
  return undefined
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

function runAgyCommand(
  binary: string,
  args: readonly string[],
  options: { timeoutMs?: number } = {}
): Promise<GeminiCliRunOutput> {
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  return new Promise((resolve) => {
    execFile(binary, [...args], { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve(toCliRunOutput(error, stdout, stderr))
    })
  })
}

export function createGeminiCli(
  platform: Pick<HostPlatform, 'id' | 'shellVariables'>,
  deps: GeminiCliDeps = {}
): GeminiCli {
  const home = deps.homeDir ?? homedir
  const resolveBinary = deps.findBinary ?? (() => findAgyBinary(platform, home()))
  const run = deps.run ?? runAgyCommand

  async function exec(args: readonly string[], timeoutMs: number): Promise<GeminiCliRunOutput | undefined> {
    const binary = await resolveBinary().catch(() => undefined)
    if (!binary) return undefined
    return run(binary, args, { timeoutMs }).catch((error: unknown): GeminiCliRunOutput => ({
      ok: false,
      message: error instanceof Error ? error.message : String(error)
    }))
  }

  return {
    resolveBinary: () => resolveBinary().catch(() => undefined),
    async authStatus(): Promise<ProviderAuthStatus> {
      const result = await exec(['login', '--status'], DEFAULT_TIMEOUT_MS)
      if (!result) return 'unavailable'
      if (!result.ok) return result.code === 'ENOENT' ? 'unavailable' : 'unknown'
      if (result.exitCode === 0) return 'signed-in'
      if (result.exitCode === 1) return 'signed-out'
      return 'unknown'
    },

    async listModels(): Promise<GeminiModel[]> {
      const result = await exec(['models'], LIST_TIMEOUT_MS)
      if (!result || !result.ok || result.exitCode !== 0) return []
      return parseModelsOutput(result.stdout)
    },

    async version(): Promise<string | undefined> {
      const result = await exec(['--version'], DEFAULT_TIMEOUT_MS)
      if (!result || !result.ok || result.exitCode !== 0) return undefined
      const trimmed = stripAnsiAndSpinner(result.stdout).trim()
      return trimmed || undefined
    },

    async listConversationsRaw(): Promise<string | undefined> {
      const result = await exec(['conversations', 'list', '--limit', '0'], LIST_TIMEOUT_MS)
      if (!result || !result.ok || result.exitCode !== 0) return undefined
      return result.stdout
    },

    async probeList(): Promise<ShellResult> {
      const result = await exec(['conversations', 'list', '--limit', '1'], DEFAULT_TIMEOUT_MS)
      if (!result) return { stdout: '', stderr: 'agy not found', exitCode: 127 }
      if (!result.ok) return { stdout: '', stderr: result.message, exitCode: 1 }
      return { stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode }
    },

    async probeAttach(): Promise<ShellResult> {
      return { stdout: '', stderr: 'attach is not supported by agy', exitCode: 1 }
    }
  }
}
