/**
 * Plattform macOS: Die Login-Shell (zsh) des Nutzers sagt einmal, wo Claude Code
 * liegt und welche Variablen gelten (ADR 0007).
 */
import { spawn } from 'node:child_process'
import { messages } from '../../../shared/i18n/current'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { OutputFilter, ShellResult } from '../../ports/claude-cli'
import type { HostPlatform } from '../../ports/host-platform'
import { parseClaudeRuntime, RESOLVE_SCRIPT, type ClaudeRuntime } from './darwin-runtime'

const SHELL_TIMEOUT_MS = 30_000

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

// -i, weil zsh nur dann ~/.zshrc lädt.
const zshArgs = (script: string): string[] => ['-l', '-i', '-c', script]

// In einfachen Anführungszeichen ersetzt zsh nichts. Das Anführungszeichen
// selbst steht außerhalb. So funktioniert es auch mit der Option RC_QUOTES.
const quoteForZsh = (text: string): string =>
  text
    .split("'")
    .map((part) => (part ? `'${part}'` : ''))
    .join("\\'") || '""'

const claudeCommand = (args: readonly string[]): string =>
  ['claude', ...args.map(quoteForZsh)].join(' ')

/** Hält die Ausgabe zurück, bis die Marke kommt, und verwirft alles bis dahin. */
function afterMarker(marker: string, forward: (data: string) => void): OutputFilter {
  /** `undefined`, sobald nichts mehr zurückgehalten wird. */
  let held: string | undefined = ''
  return {
    receive(data) {
      if (held === undefined) return forward(data)
      held += data
      const start = held.indexOf(marker)
      if (start < 0) return
      const rest = held.slice(start + marker.length)
      held = undefined
      if (rest) forward(rest)
    },
    release() {
      if (held) forward(held)
      held = undefined
    }
  }
}

/** Wie die Login-Shell einen Befehl ausführt. Tests geben eine eigene. */
export type LoginShell = (command: string, options?: { cwd?: string | undefined }) => Promise<ShellResult>
/** Startet ein Programm ohne Shell. Tests geben ein eigenes. */
export type DirectRun = (
  file: string,
  args: readonly string[],
  env: Record<string, string | undefined>,
  cwd?: string
) => Promise<ShellResult>

/** Die Umgebung für ein Terminal: Farben, und eine Locale, falls die fehlt. */
function terminalEnvironment(base: Record<string, string | undefined>): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = { ...base, COLORTERM: 'truecolor' }
  // Aus dem Finder gestartet fehlt die Locale. Dann wären Umlaute kaputt.
  if (!env['LANG'] && !env['LC_ALL'] && !env['LC_CTYPE']) env['LC_CTYPE'] = 'UTF-8'
  return env
}

const passThrough = (forward: (data: string) => void): OutputFilter => ({ receive: forward, release() {} })

/**
 * Die Plattform macOS (ADR 0007): `findClaude` liest einmal über die Login-Shell,
 * wo `claude` liegt und welche Variablen gelten. Danach starten Aufrufe und
 * Terminals das Programm direkt. Ist `claude` ein Alias oder eine Funktion,
 * oder ist die Auflösung noch nicht da, geht es wie bisher über die Shell.
 */
export function createMacPlatform(shell: LoginShell = runInLoginShell, direct: DirectRun = runDirect): HostPlatform {
  let pending: Promise<ClaudeRuntime> | undefined
  /** Die letzte fertige Auflösung, für das Terminal, das nicht warten kann. */
  let resolved: ClaudeRuntime | undefined

  function resolveAfresh(): Promise<ClaudeRuntime> {
    const run = shell(RESOLVE_SCRIPT).then((result) => {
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

  return {
    id: 'darwin',
    async findClaude() {
      const found = await resolveAfresh()
      if (found.kind === 'direct') return { stdout: found.file, stderr: '', exitCode: 0 }
      if (found.kind === 'shell') return { stdout: `claude: ${found.reason}`, stderr: '', exitCode: 0 }
      return { stdout: '', stderr: '', exitCode: 1 }
    },
    async runClaude(args, options) {
      const found = await runtime().catch(() => undefined)
      if (found?.kind === 'direct') return direct(found.file, args, found.env, options?.cwd)
      return shell(claudeCommand(args), options)
    },
    claudeTerminal(args) {
      if (resolved?.kind === 'direct') {
        return {
          file: resolved.file,
          args: [...args],
          env: terminalEnvironment(resolved.env),
          // Ohne Shell beginnt die Ausgabe direkt bei Claude Code.
          outputFilter: passThrough
        }
      }
      const startMarker = newMarker()
      return {
        file: 'zsh',
        args: zshArgs(`printf %s ${startMarker}\n${claudeCommand(args)}`),
        env: terminalEnvironment(process.env),
        outputFilter: (forward) => afterMarker(startMarker, forward)
      }
    },
    readsLocalSettingsAtRepositoryRoot: true,
    canSignalTerminalProcess: true,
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
    managedSettingsDir: () => '/Library/Application Support/ClaudeCode',
    // Wie Claude Code selbst und das Agent SDK.
    claudeDir: () => process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude'),
    desktopSessionsDirs: () => [
      join(homedir(), 'Library', 'Application Support', 'Claude', 'claude-code-sessions')
    ],
    claudeInstallCommand: 'curl -fsSL https://claude.ai/install.sh | bash'
  }
}

export const macPlatform: HostPlatform = createMacPlatform()

/** Startet `claude` ohne Shell, mit den Variablen der Login-Shell. */
function runDirect(
  file: string,
  args: readonly string[],
  env: Record<string, string | undefined>,
  cwd?: string
): Promise<ShellResult> {
  return new Promise((resolve, reject) => {
    // Ohne Eingabe: Ein Befehl, der von stdin liest, würde sonst ewig warten.
    const child = spawn(file, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (stdout += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk))
    const timeout = setTimeout(() => {
      child.kill('SIGKILL')
      child.stdout.destroy()
      child.stderr.destroy()
      reject(new Error(messages().failures.platform.claudeTimeout))
    }, SHELL_TIMEOUT_MS)
    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      if (exitCode === null) reject(new Error(messages().failures.platform.claudeEnded))
      else resolve({ stdout, stderr, exitCode })
    })
  })
}

function runInLoginShell(command: string, options: { cwd?: string | undefined } = {}): Promise<ShellResult> {
  return new Promise((resolve, reject) => {
    const marker = newMarker()
    const child = spawn('zsh', zshArgs(wrapInMarkers(command, marker)), {
      cwd: options.cwd,
      // Ohne Eingabe: Ein Befehl, der von stdin liest, würde sonst ewig warten.
      stdio: ['ignore', 'pipe', 'pipe'],
      // Eigene Sitzung ohne Terminal: Die interaktive Shell kann so bei
      // `npm run dev` nicht das Terminal an sich ziehen.
      detached: true
    })

    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (stdout += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk))

    const timeout = setTimeout(() => {
      // Die ganze Prozessgruppe beenden, nicht nur die Shell.
      if (child.pid) {
        try {
          process.kill(-child.pid, 'SIGKILL')
        } catch {
          // Die Gruppe ist schon weg.
        }
      }
      child.stdout.destroy()
      child.stderr.destroy()
      reject(new Error(messages().failures.platform.loginShellTimeout))
    }, SHELL_TIMEOUT_MS)

    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      const out = betweenMarkers(stdout, marker)
      const err = betweenMarkers(stderr, marker)
      if (exitCode === null || out === undefined || err === undefined) {
        // Ohne stderr: Startdateien der Shell können Werte ausgeben, und die Meldung landet im Protokoll (A15).
        const text = messages().failures
        reject(new Error(exitCode === null ? text.platform.loginShellFailed : `${text.platform.loginShellFailed} ${text.common.exitCode(exitCode)}`))
      } else {
        resolve({ stdout: out, stderr: err, exitCode })
      }
    })
  })
}
