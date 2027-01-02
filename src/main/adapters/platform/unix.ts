/**
 * Plattformen mit POSIX (macOS, Linux): Die Login-Shell des Nutzers sagt einmal,
 * wo Claude Code liegt und welche Variablen gelten (ADR 0007). Was sich je
 * System unterscheidet (Shell, Ordner), steht in `darwin.ts` und `linux.ts`.
 */
import { spawn, type ChildProcessByStdio } from 'node:child_process'
import { messages } from '../../../shared/i18n/current'
import { Failed, ProcessTimedOut } from '../../../shared/failure'
import { randomUUID } from 'node:crypto'
import type { Readable } from 'node:stream'
import { homedir, hostname } from 'node:os'
import { join } from 'node:path'
import type { ShellResult } from '../../ports/claude-cli'
import type { HostPlatform, PlatformId } from '../../ports/host-platform'
import { claudeNowhere, parseClaudeRuntime, type ClaudeRuntime } from './darwin-runtime'
import { withoutForeignSession } from '../../../shared/cli-calls/foreign-session'
import { findPosixGit, gitRunner, gitTerminalCommand, isFile } from './git-launch'
import { gitThread } from './git-thread'
import { runClaudePrint } from './claude-print-process'
import { afterStartupFiles } from './login-shell-env'
import { systemShellHost } from './shell-host'
import { shellEnvironment, unixShellCommand, type ShellHost } from './shell-launch'

const SHELL_TIMEOUT_MS = 30_000

/** Ein Worker für alle Git-Starts der App. */
const startGit = gitThread()

/**
 * Setzt Marken um die Ausgabe des Befehls, auf stdout und stderr. Der Befehl
 * läuft in einer Unter-Shell, damit auch nach `exit` die Endmarke kommt.
 */
function wrapInMarkers(command: string, marker: string): string {
  const mark = `printf %s ${marker}; printf %s ${marker} >&2`
  return `${mark}\n(\n${command}\n)\nminimap_status=$?\n${mark}\nexit $minimap_status`
}

/** Der Teil zwischen den beiden Marken, sonst `undefined`. */
function betweenMarkers(output: string, marker: string): string | undefined {
  const parts = output.split(marker)
  return parts.length === 3 ? parts[1] : undefined
}

/** Eindeutig, damit die Marke in keiner Ausgabe vorkommt. */
const newMarker = (): string => `__minimap_${randomUUID()}__`

// -i, weil zsh nur dann ~/.zshrc und bash nur dann ~/.bashrc lädt.
const shellArgs = (script: string): string[] => ['-l', '-i', '-c', script]

// In einfachen Anführungszeichen ersetzen zsh und bash nichts. Das
// Anführungszeichen selbst steht außerhalb. So funktioniert es auch mit der
// zsh-Option RC_QUOTES.
const quoteForShell = (text: string): string =>
  text
    .split("'")
    .map((part) => (part ? `'${part}'` : ''))
    .join("\\'") || '""'

const claudeCommand = (args: readonly string[]): string => ['claude', ...args.map(quoteForShell)].join(' ')

/**
 * Die Startzeile eines Terminals über die Login-Shell (terminal/52): `claude`
 * ersetzt die Shell mit `exec`, damit das harte Beenden `claude` trifft und
 * nicht nur die Shell. Ein Alias oder eine Funktion kennt `exec` nicht (es sucht
 * nur im PATH); dann läuft die letzte Zeile wie bisher, als letzter Befehl, den
 * bash 5.2 bei einem Alias selbst durch `claude` ersetzt. `alias` und
 * `typeset -f` verstehen zsh und bash gleich; fish fragt die App nie (`linux.ts`).
 * Scheitert `exec`, endet die Shell, statt `claude` ein zweites Mal zu suchen.
 */
const claudeTerminalCommand = (args: readonly string[]): string =>
  `alias claude >/dev/null 2>&1 || typeset -f claude >/dev/null 2>&1 || exec ${claudeCommand(args)} || exit\n` +
  claudeCommand(args)

/** Wie die Login-Shell einen Befehl ausführt. Tests geben eine eigene. */
export type LoginShell = (
  command: string,
  options?: { cwd?: string | undefined; env?: Readonly<Record<string, string>> | undefined }
) => Promise<ShellResult>
/** Startet ein Programm ohne Shell. Tests geben ein eigenes. */
export type DirectRun = (
  file: string,
  args: readonly string[],
  env: Record<string, string | undefined>,
  cwd?: string
) => Promise<ShellResult>

/**
 * Die Umgebung für ein Terminal: Farben, und eine Locale, falls die fehlt.
 * `fallbackLocale`: Unter macOS genügt `UTF-8`, unter Linux muss es eine
 * Locale geben, die das System kennt (`C.UTF-8`).
 */
function terminalEnvironment(
  base: Record<string, string | undefined>,
  fallbackLocale: string
): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = { ...base, COLORTERM: 'truecolor' }
  // Aus dem Finder oder einem Desktop-Starter gestartet fehlt oft die Locale.
  // Dann wären Umlaute kaputt.
  if (!env['LANG'] && !env['LC_ALL'] && !env['LC_CTYPE']) env['LC_CTYPE'] = fallbackLocale
  return env
}

/** Die Variablen der App ohne die Kennungen einer fremden Session (security/12), falls die Login-Shell keine nennt. */
const inheritedVariables = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(withoutForeignSession(process.env)).flatMap(([name, value]) =>
      value === undefined ? [] : [[name, value]]
    )
  )

/** Was eine POSIX-Plattform von der anderen unterscheidet. */
export interface UnixFlavor {
  id: Exclude<PlatformId, 'win32'>
  /** Die Login-Shell, etwa `zsh` oder `bash`. */
  shell: string
  /** Skript für `shell`, das `claude` auflöst (siehe `darwin-runtime.ts`). */
  resolveScript: string
  /** Locale für ein Terminal, wenn keine gesetzt ist. */
  fallbackLocale: string
  managedSettingsDir: string
  desktopSessionsDirs: () => string[]
  defaultProfileDirs: HostPlatform['defaultProfileDirs']
  /** Ob das gefundene `git` laufen kann, ohne das System etwas installieren zu lassen. Ohne Angabe: ja. */
  gitUsable?: (file: string) => Promise<boolean>
}

/**
 * Eine POSIX-Plattform (ADR 0007): `locateClaude` liest einmal über die Login-Shell,
 * wo `claude` liegt und welche Variablen gelten. Danach starten Aufrufe und
 * Terminals das Programm direkt. Ist `claude` ein Alias oder eine Funktion,
 * oder ist die Auflösung noch nicht da, geht es wie bisher über die Shell.
 * Nennt ein Start ein gewähltes Programm (`program`, cli-aufrufe/48), läuft genau
 * dieses direkt mit den Variablen der Login-Shell, auch neben einem Alias.
 * `exists`: ob es die gemerkte Datei noch gibt.
 */
export function createUnixPlatform(
  flavor: UnixFlavor,
  shell: LoginShell = (command, options) => runInLoginShell(flavor.shell, command, options),
  direct: DirectRun = runDirect,
  shellHost: ShellHost = systemShellHost,
  exists: (file: string) => boolean = isFile
): HostPlatform {
  let pending: Promise<ClaudeRuntime> | undefined
  /** Die letzte fertige Auflösung, für das Terminal, das nicht warten kann. */
  let resolved: ClaudeRuntime | undefined

  function resolveAfresh(): Promise<ClaudeRuntime> {
    const run = shell(flavor.resolveScript).then((result) => {
      const runtime = parseClaudeRuntime(result.stdout)
      if (pending === run) resolved = runtime
      return runtime
    })
    pending = run
    // Ein Fehler soll nicht für immer gelten: Der nächste Aufruf versucht es neu.
    run.catch(() => {
      if (pending === run) pending = undefined
    })
    return run
  }

  const runtime = (): Promise<ClaudeRuntime> => pending ?? resolveAfresh()

  /**
   * Die Auflösung für die Programmsuche: Ein gemerktes Fehlen oder eine verschwundene Datei gilt nicht mehr, dann
   * fragt sie die Shell neu, für Aufrufer zugleich einmal. Starts nehmen das Gemerkte (`runtime`).
   */
  async function located(): Promise<ClaudeRuntime> {
    const remembered = resolved
    const run = runtime()
    const found = await run
    const outdated = found.kind === 'missing' || (found.kind === 'direct' && !exists(found.file))
    if (found !== remembered || !outdated) return found
    return pending === run ? resolveAfresh() : runtime()
  }

  /** Was ein Start ausführt: das gewählte Programm, sonst die Auflösung; `undefined`, wenn sie scheitert. */
  async function launchOf(program: string | undefined): Promise<ClaudeRuntime | undefined> {
    const found = await runtime().catch(() => undefined)
    return program === undefined ? found : { kind: 'direct', file: program, env: found?.env ?? inheritedVariables() }
  }

  return {
    id: flavor.id,
    async locateClaude({ fresh = false } = {}) {
      const found = await (fresh ? resolveAfresh() : located())
      if (found.kind === 'direct') return { file: found.file }
      return found.kind === 'shell' ? { file: 'claude', shell: found.reason } : undefined
    },
    // Eigener Aufruf statt der gemerkten Auflösung: Seitdem kann es installiert worden sein.
    claudeMissing: () =>
      shell(flavor.resolveScript).then(
        ({ stdout }) => claudeNowhere(stdout),
        () => false
      ),
    async runClaude(args, { program, beforeRun, ...given } = {}) {
      const options = Object.keys(given).length ? given : undefined
      const found = await launchOf(program)
      beforeRun?.()
      if (found?.kind === 'direct') {
        const env = options?.env ? { ...found.env, ...options.env } : found.env
        return direct(found.file, args, env, options?.cwd)
      }
      return shell(claudeCommand(args), options)
    },
    async printClaude(args, { program, ...options }, stdout) {
      const found = await launchOf(program)
      if (!found || found.kind === 'missing') return { reason: 'not-installed' }
      if (found.kind !== 'direct') return { reason: 'unsupported' }
      if (options.mayStart && !(await options.mayStart())) return { reason: 'canceled' }
      return runClaudePrint(found.file, args, found.env, options, stdout)
    },
    runGit: gitRunner(
      async (refresh) =>
        findPosixGit(
          await (refresh ? resolveAfresh() : runtime()).then(
            (found) => found.env,
            () => ({ ...process.env })
          ),
          isFile,
          flavor.gitUsable
        ),
      (git, args, { cwd, timeoutMs, signal }) => startGit(git.file, args, { cwd, env: git.env, timeoutMs, signal })
    ),
    claudeTerminal(args, program, variables) {
      const file = program ?? (resolved?.kind === 'direct' ? resolved.file : undefined)
      if (file !== undefined) {
        return {
          file,
          args: [...args],
          env: terminalEnvironment(resolved?.env ?? inheritedVariables(), flavor.fallbackLocale),
          // Ohne Shell beginnt die Ausgabe direkt bei Claude Code.
          startMarker: null
        }
      }
      const startMarker = newMarker()
      const own = afterStartupFiles(variables)
      return {
        file: flavor.shell,
        args: shellArgs(`${own.script}printf %s ${startMarker}\n${claudeTerminalCommand(args)}`),
        env: { ...terminalEnvironment(inheritedVariables(), flavor.fallbackLocale), ...own.env },
        startMarker
      }
    },
    readsLocalSettingsAtRepositoryRoot: true,
    async shellVariables<Name extends string>(names: readonly Name[]) {
      // Die Meldung der Shell kann Werte enthalten, etwa mit `set -x`. Darum
      // kommt sie nicht weiter.
      const { env } = await runtime().catch(() => {
        throw new Error('Die Variablen der Login-Shell ließen sich nicht lesen.')
      })
      const found: Partial<Record<Name, string>> = {}
      for (const name of names) {
        const value = env[name]
        if (value) found[name] = value
      }
      return found
    },
    async agentEnvironment(terminal) {
      const env = (await runtime().catch(() => undefined))?.env ?? inheritedVariables()
      return terminal ? terminalEnvironment(env, flavor.fallbackLocale) : { ...env }
    },
    managedSettingsDir: () => flavor.managedSettingsDir,
    // Wie Claude Code selbst und das Agent SDK.
    claudeDir: () => process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude'),
    desktopSessionsDirs: flavor.desktopSessionsDirs,
    defaultProfileDirs: flavor.defaultProfileDirs,
    machineName: () => hostname(),
    claudeInstallCommand: 'curl -fsSL https://claude.ai/install.sh | bash',
    shellTerminal: () => unixShellCommand(flavor, shellHost),
    async gitTerminal() {
      const env = await runtime().then(
        (found) => found.env,
        () => ({ ...process.env })
      )
      const found = await findPosixGit(env, isFile, flavor.gitUsable)
      return found && gitTerminalCommand(found.file, shellEnvironment(env, flavor.fallbackLocale))
    }
  }
}

/**
 * Sammelt stdout und stderr eines Kindprozesses bis zum Ende. `kill` beendet ihn
 * nach dem Zeitlimit; `finish` macht aus Ausgabe und Exitcode das Ergebnis oder
 * einen Fehler.
 */
function collect(
  child: ChildProcessByStdio<null, Readable, Readable>,
  timeoutMessage: string,
  kill: () => void,
  finish: (exitCode: number | null, stdout: string, stderr: string) => ShellResult | Error
): Promise<ShellResult> {
  return new Promise((resolve, reject) => {
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (stdout += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk))
    const timeout = setTimeout(() => {
      kill()
      child.stdout.destroy()
      child.stderr.destroy()
      reject(new ProcessTimedOut(timeoutMessage))
    }, SHELL_TIMEOUT_MS)
    // Nach dem ersten erfolgreichen Start ist ein Kanalfehler kein Beleg für das Ende.
    let started = false
    child.once('spawn', () => (started = true))
    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(started ? error : new Failed('not-started', error.message))
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      const result = finish(exitCode, stdout, stderr)
      if (result instanceof Error) reject(result)
      else resolve(result)
    })
  })
}

/** Ein synchron gescheiterter spawn liefert noch keinen Kindprozess. */
function spawnCommand(
  file: string,
  args: readonly string[],
  options: { cwd?: string | undefined; env?: NodeJS.ProcessEnv | undefined; detached?: boolean }
) {
  try {
    return spawn(file, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (error) {
    throw new Failed('not-started', error instanceof Error ? error.message : String(error))
  }
}

/** Startet `claude` ohne Shell, mit den Variablen der Login-Shell. */
function runDirect(
  file: string,
  args: readonly string[],
  env: Record<string, string | undefined>,
  cwd?: string
): Promise<ShellResult> {
  // Ohne Eingabe: Ein Befehl, der von stdin liest, würde sonst ewig warten.
  const child = spawnCommand(file, args, { cwd, env })
  return collect(
    child,
    messages().failures.platform.claudeTimeout,
    () => child.kill('SIGKILL'),
    (exitCode, stdout, stderr) =>
      exitCode === null ? new Error(messages().failures.platform.claudeEnded) : { stdout, stderr, exitCode }
  )
}

function runInLoginShell(
  shell: string,
  command: string,
  options: { cwd?: string | undefined; env?: Readonly<Record<string, string>> | undefined } = {}
): Promise<ShellResult> {
  const marker = newMarker()
  const own = afterStartupFiles(options.env)
  const child = spawnCommand(shell, shellArgs(wrapInMarkers(own.script + command, marker)), {
    cwd: options.cwd,
    // Die Variablen der App ohne die Kennungen einer fremden Session (security/12), eigene (worktree-management/07) dazu.
    env: { ...inheritedVariables(), ...own.env },
    // Eigene Sitzung ohne Terminal: Die interaktive Shell kann so bei
    // `npm run dev` nicht das Terminal an sich ziehen.
    detached: true
  })
  return collect(
    child,
    messages().failures.platform.loginShellTimeout,
    () => {
      // Die ganze Prozessgruppe beenden, nicht nur die Shell.
      if (child.pid) {
        try {
          process.kill(-child.pid, 'SIGKILL')
        } catch {
          // Die Gruppe ist schon weg.
        }
      }
    },
    (exitCode, stdout, stderr) => loginShellResult(exitCode, stdout, stderr, marker)
  )
}

/** Das Ergebnis eines Befehls in der Login-Shell: nur, was zwischen den Marken steht. */
export function loginShellResult(
  exitCode: number | null,
  stdout: string,
  stderr: string,
  marker: string
): ShellResult | Error {
  const out = betweenMarkers(stdout, marker)
  const err = betweenMarkers(stderr, marker)
  if (exitCode !== null && out !== undefined && err !== undefined) return { stdout: out, stderr: err, exitCode }
  // Ohne stderr: Startdateien der Shell können Werte ausgeben, und die Meldung landet im Protokoll (A15).
  const text = messages().failures
  return new Error(
    exitCode === null
      ? text.platform.loginShellFailed
      : `${text.platform.loginShellFailed} ${text.common.exitCode(exitCode)}`
  )
}
