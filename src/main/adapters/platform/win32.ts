import { messages } from '../../../shared/i18n/current'
import { absolutePath } from '../../../shared/brands'
import { layeredVariables } from '../../../shared/cli-calls/environment'
import { Failed, ProcessTimedOut } from '../../../shared/failure'
import { homedir, hostname } from 'node:os'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import { timingSink } from '../../../shared/util/timing'
import commandWorker from './win32-command?modulePath'
import type { WindowsCommand, WindowsCommandCancel, WindowsCommandResult } from './win32-command'
import type { AgentCliResult } from '../../ports/agent-cli'
import type { ClaudePrintOptions, ShellResult } from '../../ports/claude-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { existsSync } from 'node:fs'
import type { GitRun } from '../../ports/git-cli'
import { findInFolders, gitEnvironment, gitRunner, gitTerminalCommand, hasGitOverrides, isFile } from './git-launch'
import {
  chosenProgramLaunch,
  claudeAbsent,
  claudeEnvironment,
  findClaudeLaunch,
  searchFoldersOf,
  type ClaudeLaunch
} from './win32-launch'
import printWorker from './claude-print-process?modulePath'
import {
  printEnvironment,
  printInput,
  type WindowsPrint,
  type WindowsPrintCommand,
  type WindowsPrintMessage
} from './claude-print-process'
import { systemShellHost } from './shell-host'
import { shellEnvironment, windowsShellCommand, type ShellHost } from './shell-launch'

const roamingFolder = (): string => process.env['APPDATA'] || join(homedir(), 'AppData', 'Roaming')
const localFolder = (): string => process.env['LOCALAPPDATA'] || join(homedir(), 'AppData', 'Local')

function findLaunch(): ClaudeLaunch | undefined {
  return findClaudeLaunch(process.env['PATH'] ?? '', homedir())
}

/** `claude` ist gar nicht gestartet (etwa die Datei fehlt). Nur dann darf ein Aufruf wiederholt werden. */
export class ClaudeNotStarted extends Failed {
  override name = 'ClaudeNotStarted'
  constructor(message: string) {
    super('not-started', message)
  }
}

/** Der Befehl lief bis zum Zeitlimit. */
export class CommandTimedOut extends ProcessTimedOut {}

/** `git.exe` im PATH, wie es Git for Windows einträgt (`…\Git\cmd`). */
function findGit(): string | undefined {
  return findInFolders(searchFoldersOf(process.env['PATH'] ?? '', ''), 'git.exe', isFile, join)
}

/** Ein Worker, der nicht startet, meist bei vollem Speicher (Nachlauf 02): lesbar statt nur „EINVAL“. */
export function readableWorkerFailure(error: unknown): unknown {
  const code = (error as { code?: unknown } | undefined)?.code
  if (code !== 'EINVAL' && code !== 'ENOMEM') return error
  return new Error(messages().failures.platform.workerNoMemory(code), { cause: error })
}

function runInWorker(
  file: string,
  args: readonly string[],
  cwd?: string,
  command?: string,
  env: Readonly<Record<string, string>> = {}
): Promise<ShellResult> {
  const text = messages().failures.platform
  return startInWorker({
    kind: 'minimap.windows-command',
    file,
    args,
    cwd,
    env: layeredVariables(true, claudeEnvironment(), env),
    timing: command,
    texts: { timeout: text.claudeTimeout, ended: text.claudeEnded }
  })
}

/** Startet `git` im Worker; Gründe statt Ausnahmen. Ein Abbruch ergibt `failed`. */
export async function runGitInWorker(
  file: string,
  args: readonly string[],
  cwd: string | undefined,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<GitRun> {
  const text = messages().failures.platform
  if (hasGitOverrides(process.env)) return { reason: 'refused' }
  if (signal?.aborted) return { reason: 'failed' }
  try {
    const run = await startInWorker(
      {
        kind: 'minimap.windows-command',
        file,
        args,
        cwd,
        env: gitEnvironment(process.env),
        timeoutMs,
        cancellable: signal !== undefined,
        texts: { timeout: text.gitTimeout, ended: text.gitEnded }
      },
      signal
    )
    return unlessCancelled(run, signal)
  } catch (error) {
    return gitFailure(error)
  }
}

/** Beendet `taskkill /F` den Prozess, endet er mit Exit-Code 1: Das ist kein Ergebnis, sondern `failed`. */
export function unlessCancelled(run: GitRun, signal?: AbortSignal): GitRun {
  return signal?.aborted ? { reason: 'failed' } : run
}

/** Der Grund zu einem Fehler des Workers: git fehlt, Zeitlimit oder sonst gescheitert. */
export function gitFailure(error: unknown): GitRun {
  if (error instanceof ClaudeNotStarted) return { reason: 'missing' }
  return { reason: error instanceof CommandTimedOut ? 'timeout' : 'failed' }
}

/** Der Fehler zu einer gescheiterten Antwort des Workers: nicht gestartet, zu lange gelaufen oder sonst gescheitert. */
function workerError(message: { error: string; notStarted?: boolean; timedOut?: boolean }): Error {
  if (message.notStarted) return new ClaudeNotStarted(message.error)
  return message.timedOut ? new CommandTimedOut(message.error) : new Error(message.error)
}

/**
 * Startet den Befehl im Worker. Mit `signal` (worktree-management/19) beendet
 * der Worker den Prozess samt allem, was er startete; das Ergebnis kommt
 * erst, wenn er zu ist.
 */
function startInWorker(command: WindowsCommand, signal?: AbortSignal): Promise<ShellResult> {
  const timing = command.timing ? timingSink() : undefined
  const text = messages().failures.platform
  return new Promise((resolve, reject) => {
    // CreateProcess kann unter Windows schon vor der Rückgabe von spawn blockieren.
    let worker: Worker
    try {
      worker = new Worker(commandWorker, { workerData: { ...command, timing: timing ? command.timing : undefined } })
    } catch (error) {
      const cause = readableWorkerFailure(error)
      reject(new Failed('not-started', cause instanceof Error ? cause.message : String(cause)))
      return
    }
    const cancel = (): void => worker.postMessage('minimap.windows-command.cancel' satisfies WindowsCommandCancel)
    signal?.addEventListener('abort', cancel, { once: true })
    worker.once('exit', () => signal?.removeEventListener('abort', cancel))
    worker.once('message', (message: WindowsCommandResult) => {
      if (timing) message.timings.forEach(timing)
      if ('error' in message) reject(workerError(message))
      else resolve(message.result)
    })
    worker.once('error', (error) => reject(readableWorkerFailure(error)))
    worker.once('exit', (code) => reject(new Error(text.workerEnded(code))))
  })
}

/** Der Worker wartet mit der ersten Zeile auf die Belegung im Hauptprozess.
 * Bei Worker-Verlust fehlt der Exit-Beleg, die Belegung bleibt erhalten. */
function printGuard(worker: Worker, beforeInput: ClaudePrintOptions['beforeInput'], signal: AbortSignal) {
  let finished!: () => void
  const exited = new Promise<void>((resolve) => {
    finished = resolve
  })
  const permit = (allowed: boolean) =>
    worker.postMessage({ allowed: allowed && !signal.aborted } satisfies WindowsPrintCommand)
  return {
    finished,
    guard(pid: number | undefined) {
      if (!beforeInput || signal.aborted) permit(false)
      else void beforeInput(pid, exited).then(permit, () => permit(false))
    }
  }
}

function printInWorker(
  launch: ClaudeLaunch,
  args: readonly string[],
  { signal, onInput, beforeInput, program: _program, ...options }: ClaudePrintOptions,
  stdout: (text: string) => void
): Promise<AgentCliResult> {
  if (signal.aborted) return Promise.resolve({ reason: 'canceled' })
  return new Promise((resolve) => {
    const { file, prefixArgs } = launch
    const inherited = printEnvironment(claudeEnvironment())
    const input: WindowsPrint = {
      kind: 'minimap.windows-print',
      file,
      args: [...prefixArgs, ...args],
      env: inherited,
      interactive: !!onInput,
      guarded: !!beforeInput,
      // Hier geschichtet, nicht im Worker: Der lädt nur sich selbst und legt `options.env` unverändert darüber.
      options: { ...options, env: layeredVariables(true, inherited, options.env ?? {}) }
    }
    let worker: Worker
    try {
      worker = new Worker(printWorker, { workerData: input, env: {} })
    } catch {
      resolve({ reason: 'failed' })
      return
    }
    const inputChannel = printInput((line) => worker.postMessage({ line } satisfies WindowsPrintCommand))
    const stop = () => {
      inputChannel.close()
      worker.postMessage(null)
    }
    function finish(result: AgentCliResult): void {
      inputChannel.close()
      signal.removeEventListener('abort', stop)
      resolve(result)
    }
    signal.addEventListener('abort', stop, { once: true })
    if (signal.aborted) stop()
    const guard = printGuard(worker, beforeInput, signal)
    worker.on('message', (message: WindowsPrintMessage) => {
      if (message.kind === 'ready') {
        if (!signal.aborted) onInput?.(inputChannel.write)
      } else if (message.kind === 'input-closed') inputChannel.close()
      else if (message.kind === 'guard') guard.guard(message.pid)
      else if (message.kind === 'exited') guard.finished()
      else if (message.kind === 'stdout') stdout(message.text)
      else finish(message.result)
    })
    worker.once('error', () => finish({ reason: 'unclear' }))
    worker.once('exit', () => finish({ reason: 'unclear' }))
  })
}

interface WindowsLaunchDependencies {
  find(): ClaudeLaunch | undefined
  /** Wie ein gewählter Pfad startet (cli-aufrufe/07); ohne Angabe wie `chosenProgramLaunch` mit dem PATH. */
  launchOf?(file: string): ClaudeLaunch | undefined
  exists(file: string): boolean
  /** `env` kommt zu den Variablen für `claude` dazu (worktree-management/07). */
  run(
    file: string,
    args: readonly string[],
    cwd?: string,
    command?: string,
    env?: Readonly<Record<string, string>>
  ): Promise<ShellResult>
  findGit(): string | undefined
  runGit(
    file: string,
    args: readonly string[],
    cwd: string | undefined,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<GitRun>
}

/**
 * Die Plattform Windows. Wo `claude` liegt, sucht sie wie macOS einmal und
 * merkt es sich (A7): Die Suche prüft je Ordner im PATH mehrere Dateien, und
 * `claude agents` läuft alle zwei Sekunden. Neu gesucht wird mit `locateClaude`
 * und `fresh` (Start der App, „Erneut prüfen“) und wenn das Gemerkte nicht mehr da
 * ist. Nennt ein Start ein gewähltes Programm (`program`, cli-aufrufe/48), läuft nur
 * dieses; fehlt es, startet nichts.
 */
export function createWindowsPlatform(
  deps: WindowsLaunchDependencies = {
    find: findLaunch,
    exists: existsSync,
    run: runInWorker,
    findGit,
    runGit: runGitInWorker
  },
  shellHost: ShellHost = systemShellHost
): HostPlatform {
  let known: ClaudeLaunch | undefined
  const launchOf = deps.launchOf ?? ((file: string) => chosenProgramLaunch(file, process.env['PATH'] ?? ''))

  function findAfresh(): ClaudeLaunch | undefined {
    known = deps.find()
    return known
  }

  function required(found: ClaudeLaunch | undefined): ClaudeLaunch {
    if (!found) throw new ClaudeNotStarted(messages().failures.platform.claudeExeMissing)
    return found
  }

  /** Das Gemerkte, solange die Datei noch da ist; sonst neu gesucht. */
  const present = (): ClaudeLaunch | undefined => (known && deps.exists(known.file) ? known : findAfresh())

  return {
    id: 'win32',
    async locateClaude({ fresh = false } = {}) {
      const found = fresh ? findAfresh() : present()
      return found && { file: found.found }
    },
    claudeMissing: async () => claudeAbsent(process.env['PATH'] ?? '', homedir()),
    async runClaude(args, { cwd, timing, env, program, beforeRun } = {}) {
      // Nur mit Variablen ein fünftes Argument: Sonst bleibt der Aufruf, wie er war.
      const run = (launch: ClaudeLaunch) => {
        beforeRun?.()
        return deps.run(launch.file, [...launch.prefixArgs, ...args], cwd, timing, ...(env ? [env] : []))
      }
      // Ein gewähltes Programm ersetzt nichts (cli-aufrufe/48).
      if (program !== undefined) return run(required(launchOf(program)))
      const used = required(known ?? findAfresh())
      try {
        return await run(used)
      } catch (error) {
        // Nur wenn `claude` gar nicht lief und das Gemerkte fehlt (deinstalliert,
        // aktualisiert): einmal neu suchen. Lief es schon, etwa bis zur Zeitüberschreitung,
        // könnte ein zweiter Aufruf `claude --bg` doppelt starten (Nachlauf 02).
        if (!(error instanceof ClaudeNotStarted) || deps.exists(used.file)) throw error
        if (known === used) known = undefined
        return run(required(known ?? findAfresh()))
      }
    },
    async printClaude(args, { mayStart, ...options }, stdout) {
      // Die Prüfung bleibt im Hauptprozess. Funktionen können nicht in den Worker kopiert werden.
      if (mayStart && !(await mayStart())) return { reason: 'canceled' }
      const found = options.program === undefined ? present() : launchOf(options.program)
      return found ? printInWorker(found, args, options, stdout) : Promise.resolve({ reason: 'not-installed' })
    },
    // Nur mit Signal ein fünftes Argument (worktree-management/19).
    runGit: gitRunner(deps.findGit, (git, args, { cwd, timeoutMs, signal }) =>
      deps.runGit(git, args, cwd, timeoutMs, ...(signal ? [signal] : []))
    ),
    claudeTerminal(args, program) {
      // Selten: Hier lohnt die Prüfung vorab, ein Terminal kann nicht wiederholen.
      const { file, prefixArgs } = required(program === undefined ? present() : launchOf(program))
      return {
        file,
        args: [...prefixArgs, ...args],
        env: claudeEnvironment(),
        // Ohne Shell beginnt die Ausgabe direkt bei Claude Code.
        startMarker: null
      }
    },
    readsLocalSettingsAtRepositoryRoot: false,
    async shellVariables<Name extends string>(names: readonly Name[]) {
      const found: Partial<Record<Name, string>> = {}
      for (const name of names) {
        const value = process.env[name]
        if (value) found[name] = value
      }
      return found
    },
    agentEnvironment: async (terminal) => (terminal ? claudeEnvironment() : { ...process.env }),
    managedSettingsDir: () =>
      join(process.env['ProgramW6432'] || process.env['ProgramFiles'] || 'C:\\Program Files', 'ClaudeCode'),
    claudeDir: () => process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude'),
    desktopSessionsDirs() {
      const packaged = join(localFolder(), 'Packages', 'Claude_pzs8sxrjxfjjc', 'LocalCache', 'Roaming')
      return [roamingFolder(), packaged].map((root) => join(root, 'Claude', 'claude-code-sessions'))
    },
    defaultProfileDirs: () => ({
      userData: absolutePath(join(roamingFolder(), 'Minimap')),
      sandboxes: absolutePath(join(localFolder(), 'Minimap', 'Sandboxes'))
    }),
    machineName: () => hostname(),
    claudeInstallCommand: 'irm https://claude.ai/install.ps1 | iex',
    shellTerminal: () => windowsShellCommand(shellHost),
    async gitTerminal() {
      const file = deps.findGit()
      return file === undefined ? undefined : gitTerminalCommand(file, shellEnvironment(process.env, undefined))
    }
  }
}

export const windowsPlatform: HostPlatform = createWindowsPlatform()
