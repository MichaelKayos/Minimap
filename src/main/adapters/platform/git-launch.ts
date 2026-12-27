/**
 * Wo `git` liegt und wie es startet (ADR 0016, 0017), für alle Plattformen:
 * gesucht im PATH der Benutzerumgebung, gestartet ohne Shell, ohne Rückfrage
 * nach Zugangsdaten und ohne optionale Sperren.
 */
import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'
import { posix } from 'node:path'
import type { GitRun } from '../../ports/git-cli'
import type { HostPlatform, ShellCommand } from '../../ports/host-platform'
import { spawnFailure } from '../../../shared/util/spawn-failure'

type Environment = Record<string, string | undefined>

/** Eine geerbte Git-Aufrufumgebung (etwa aus einem Hook) darf die ausgewählte
 * Arbeitskopie nicht umlenken. Nicht die Shell oder process.env selbst ändern. */
const LOCAL_GIT = new Set([
  'GIT_DIR',
  'GIT_SEQUENCE_EDITOR',
  'GIT_EDITOR',
  'GIT_COMMON_DIR',
  'GIT_WORK_TREE',
  'GIT_IMPLICIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_QUARANTINE_PATH',
  'GIT_PREFIX',
  'GIT_SHALLOW_FILE',
  'GIT_GRAFT_FILE',
  'GIT_REPLACE_REF_BASE',
  'GIT_NO_REPLACE_OBJECTS',
  'GIT_CEILING_DIRECTORIES',
  'GIT_DISCOVERY_ACROSS_FILESYSTEM',
  'GIT_NAMESPACE'
])

function checkoutEnvironment(env: Environment): Environment {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !LOCAL_GIT.has(name.toUpperCase())))
}

/** Aufrufbezogene Konfiguration kann sowohl core.worktree als auch Vorgaben
 * zu Hooks oder Signaturen enthalten. Dann keinen Start statt stillen Entfernens. */
export function hasGitOverrides(env: Environment): boolean {
  const values = new Map(Object.entries(env).map(([name, value]) => [name.toUpperCase(), value]))
  if (values.get('GIT_CONFIG') || values.get('GIT_CONFIG_PARAMETERS')) return true
  const count = Number(values.get('GIT_CONFIG_COUNT') ?? 0)
  if (!Number.isSafeInteger(count) || count < 0 || count > values.size) return true
  // Desktop-Umgebungen reichen Anmeldehelfer und HTTP-Optionen auf diesem Weg durch.
  for (let i = 0; i < count; i++) {
    if (!/^(credential|http)\./i.test(values.get('GIT_CONFIG_KEY_' + i) ?? '')) return true
  }
  return false
}

/** Eine Datei, kein Ordner und nichts, was fehlt. */
export function isFile(path: string): boolean {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/**
 * `runGit` einer Plattform: Wo `git` liegt, wird einmal gesucht und gemerkt.
 * Fehlt es beim Start (deinstalliert, verschoben), sucht der nächste Aufruf neu.
 */
export function gitRunner<Launch extends string | { file: string }>(
  find: (refresh?: boolean) => Launch | undefined | Promise<Launch | undefined>,
  run: (
    launch: Launch,
    args: readonly string[],
    options: { cwd?: string; timeoutMs: number; signal?: AbortSignal | undefined }
  ) => Promise<GitRun>
): HostPlatform['runGit'] {
  let pending: Promise<Launch | undefined> | undefined
  return async (args, options) => {
    if (options.refresh) pending = undefined
    const lookup = (pending ??= Promise.resolve(find(options.refresh)))
    const launch = await lookup.catch(() => undefined)
    if (launch === undefined) {
      if (pending === lookup) pending = undefined
      return { reason: 'missing' }
    }
    const file = typeof launch === 'string' ? launch : launch.file
    options.inspect?.(file)
    if (options.expectedFile && options.expectedFile !== file) return { reason: 'missing' }
    const guard = options.beforeStart
    if (guard && (!(await guard.validate()) || !guard.current())) return { reason: 'refused' }
    if (options.expectedFile && pending !== lookup) return { reason: 'refused' }
    const result = await run(launch, args, options)
    if ('reason' in result && result.reason === 'missing' && pending === lookup) pending = undefined
    return result
  }
}

/**
 * `git` unter macOS und Linux: im PATH der Login-Shell (aus dem Finder gestartet
 * kennt die App nur /usr/bin), wenn `usable` es zulässt.
 */
export async function findPosixGit(
  env: Environment,
  exists: (path: string) => boolean,
  usable: (file: string) => Promise<boolean> = async () => true
): Promise<{ file: string; env: Environment } | undefined> {
  const folders = (env['PATH'] ?? '').split(':').filter((folder) => posix.isAbsolute(folder))
  const file = findInFolders(folders, 'git', exists, posix.join)
  if (!file || !(await usable(file))) return undefined
  return { file, env: gitEnvironment(env) }
}

/**
 * `git` für das sichtbare Terminal (ADR 0022, I6): Die Umgebung ist die einer
 * Shell, ohne `GIT_TERMINAL_PROMPT=0`, damit Git dort fragen kann, wie im
 * Terminal des Nutzers.
 */
export function gitTerminalCommand(file: string, env: Environment): ShellCommand | undefined {
  if (hasGitOverrides(env)) return undefined
  return { file, args: [], env: checkoutEnvironment(env), name: 'git' }
}

/** Die Umgebung für `git`: Es fragt nie im Terminal nach und sperrt den Index nicht. */
export function gitEnvironment(base: Record<string, string | undefined>): Record<string, string | undefined> {
  return { ...checkoutEnvironment(base), GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }
}

/** Die erste Datei `name` in den Ordnern; nur absolute Ordner, der Arbeitsordner kann fremd sein. */
export function findInFolders(
  folders: readonly string[],
  name: string,
  isFile: (path: string) => boolean,
  join: (folder: string, name: string) => string
): string | undefined {
  for (const folder of folders) {
    const file = join(folder, name)
    if (isFile(file)) return file
  }
  return undefined
}

/**
 * Startet `git` direkt und sammelt die Ausgabe; Gründe statt Ausnahmen. Ein
 * Abbruch über `signal` beendet `git` mit SIGTERM, so räumt `worktree add`
 * seinen halben Ordner selbst weg; das Ergebnis kommt erst, wenn es zu ist.
 */
export function spawnGit(
  file: string,
  args: readonly string[],
  options: {
    cwd?: string | undefined
    env: Record<string, string | undefined>
    timeoutMs: number
    signal?: AbortSignal | undefined
  }
): Promise<GitRun> {
  if (hasGitOverrides(options.env)) return Promise.resolve({ reason: 'refused' })
  if (options.signal?.aborted) return Promise.resolve({ reason: 'failed' })
  return new Promise((resolve) => {
    let settled = false
    const cancel = (): void => void child.kill('SIGTERM')
    const finish = (run: GitRun): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      options.signal?.removeEventListener('abort', cancel)
      resolve(run)
    }
    let child: ReturnType<typeof spawn>
    try {
      // Ohne Eingabe: Ein Befehl, der von stdin liest, würde sonst ewig warten.
      child = spawn(file, args, { cwd: options.cwd, env: options.env, stdio: ['ignore', 'pipe', 'pipe'] })
    } catch {
      resolve({ reason: 'missing' })
      return
    }
    let stdout = ''
    let stderr = ''
    child.stdout?.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk))
    child.stderr?.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk))
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      finish({ reason: 'timeout' })
    }, options.timeoutMs)
    options.signal?.addEventListener('abort', cancel, { once: true })
    child.on('error', (error: NodeJS.ErrnoException) => finish({ reason: spawnFailure(error) }))
    child.on('close', (exitCode) =>
      finish(exitCode === null || options.signal?.aborted ? { reason: 'failed' } : { stdout, stderr, exitCode })
    )
  })
}
