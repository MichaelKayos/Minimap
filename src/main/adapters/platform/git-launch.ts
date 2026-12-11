/**
 * Wo `git` liegt und wie es startet (ADR 0016, 0017), für alle Plattformen:
 * gesucht im PATH der Benutzerumgebung, gestartet ohne Shell, ohne Rückfrage
 * nach Zugangsdaten und ohne optionale Sperren.
 */
import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'
import { posix } from 'node:path'
import type { GitRun } from '../../ports/git-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { spawnFailure } from '../../../shared/util/spawn-failure'

type Environment = Record<string, string | undefined>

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
export function gitRunner<Launch>(
  find: () => Launch | undefined | Promise<Launch | undefined>,
  run: (
    launch: Launch,
    args: readonly string[],
    options: { cwd?: string; timeoutMs: number; signal?: AbortSignal | undefined }
  ) => Promise<GitRun>
): HostPlatform['runGit'] {
  let known: Launch | undefined
  return async (args, options) => {
    known ??= await find()
    if (known === undefined) return { reason: 'missing' }
    const result = await run(known, args, options)
    if ('reason' in result && result.reason === 'missing') known = undefined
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

/** Die Umgebung für `git`: Es fragt nie im Terminal nach und sperrt den Index nicht. */
export function gitEnvironment(base: Record<string, string | undefined>): Record<string, string | undefined> {
  return { ...base, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }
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
