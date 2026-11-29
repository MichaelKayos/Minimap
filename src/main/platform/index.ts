/**
 * Baustein „Plattform“: kapselt Login-Shell, Claude-Ordner, die Ordner mit den
 * Vorgaben einer Firma und den Datensätzen der Claude-Desktop-App, die
 * Kürzel-Taste und den Namen des Dateimanagers.
 * Windows bekommt später eine zweite Umsetzung von `Platform`.
 */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'

export interface ShellResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface TerminalCommand {
  file: string
  args: string[]
  env: Record<string, string | undefined>
  /** Schneidet die Ausgabe der Startdateien weg. Den Rest gibt er an `forward`. */
  outputFilter(forward: (data: string) => void): OutputFilter
}

export interface OutputFilter {
  /** Für jedes Stück Ausgabe aus dem Terminal. */
  receive(data: string): void
  /**
   * Gibt das Zurückgehaltene doch noch aus, falls der Befehl nie anfängt: Dann
   * steht darin der Fehler oder eine Rückfrage der Shell.
   */
  release(): void
}

export interface Platform {
  /**
   * Führt einen Befehl in der Login-Shell des Nutzers aus, mit dessen `PATH`,
   * Aliasen und Umgebungsvariablen. Das Ergebnis enthält nur die Ausgabe des
   * Befehls, nicht die der Startdateien.
   * Ein Exit-Code ungleich 0 ist ein normales Ergebnis. Das Promise schlägt
   * fehl, wenn die Shell nicht startet, den Befehl nicht ausführt oder das
   * Zeitlimit überschreitet.
   */
  runInLoginShell(command: string, options?: { cwd?: string }): Promise<ShellResult>
  /** Wie ein Befehl in der Login-Shell des Nutzers in einem Terminal läuft. */
  loginShellTerminal(command: string): TerminalCommand
  /**
   * Macht aus einem beliebigen Text genau ein Wort eines Befehls für die
   * Login-Shell: Nichts darin wird ersetzt oder ausgeführt.
   */
  quoteForShell(text: string): string
  /**
   * Die Werte genau dieser Variablen, so wie ein Programm in der Login-Shell
   * sie bekommt. Was nicht gesetzt ist, fehlt.
   */
  shellVariables<Name extends string>(names: readonly Name[]): Promise<Partial<Record<Name, string>>>
  /** Ordner mit den Einstellungen, die eine Firma für Claude Code vorgibt. */
  managedSettingsDir(): string
  /** Ordner, in dem Claude Code seine Daten ablegt. */
  claudeDir(): string
  /** Ordner, in dem die Claude-Desktop-App je Code-Session einen Datensatz ablegt. */
  desktopSessionsDir(): string
  /** Menüeintrag, der eine Datei im Dateimanager des Systems zeigt. */
  showInFolderLabel: string
  /** Befehl, mit dem der Nutzer Claude Code installiert. */
  claudeInstallCommand: string
  /** Eigenschaft eines Tastatur-Ereignisses, die für Kürzel gilt (Cmd bzw. Strg). */
  shortcutModifier: 'metaKey' | 'ctrlKey'
  /** Kürzel mit dieser Taste, so wie das Menü es schreibt. */
  menuShortcut(key: string): string
}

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

const macPlatform: Platform = {
  loginShellTerminal(command) {
    const startMarker = newMarker()
    const env: Record<string, string | undefined> = { ...process.env, COLORTERM: 'truecolor' }
    // Aus dem Finder gestartet fehlt die Locale. Dann wären Umlaute kaputt.
    if (!env['LANG'] && !env['LC_ALL'] && !env['LC_CTYPE']) env['LC_CTYPE'] = 'UTF-8'
    return {
      file: 'zsh',
      args: zshArgs(`printf %s ${startMarker}\n${command}`),
      env,
      outputFilter: (forward) => afterMarker(startMarker, forward)
    }
  },
  runInLoginShell(command, options = {}) {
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
        reject(new Error(`Zeitlimit der Login-Shell überschritten: ${command}`))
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
          reject(new Error(`Die Login-Shell hat den Befehl nicht ausgeführt: ${command}\n${stderr}`))
        } else {
          resolve({ stdout: out, stderr: err, exitCode })
        }
      })
    })
  },
  // In einfachen Anführungszeichen ersetzt zsh nichts. Nur das Anführungszeichen
  // selbst steht außerhalb. Nie stehen dort zwei nebeneinander: Mit der Option
  // RC_QUOTES des Nutzers wären sie sonst ein Zeichen im Text.
  quoteForShell: (text) =>
    text
      .split("'")
      .map((part) => (part ? `'${part}'` : ''))
      .join("\\'") || '""',
  async shellVariables<Name extends string>(names: readonly Name[]) {
    // `printenv` zeigt nur, was exportiert ist. Das Nullzeichen trennt auch
    // Werte mit mehreren Zeilen.
    const command = names.map((name) => `printenv ${name}\nprintf '\\0'`).join('\n')
    // Die Meldung der Shell kann Werte enthalten, etwa mit `set -x`. Darum
    // kommt sie nicht weiter.
    const result = await macPlatform.runInLoginShell(command).catch(() => {
      throw new Error('Die Variablen der Login-Shell ließen sich nicht lesen.')
    })
    const values = result.stdout.split('\0')
    const found: Partial<Record<Name, string>> = {}
    names.forEach((name, index) => {
      const value = values[index]?.replace(/\n$/, '')
      if (value) found[name] = value
    })
    return found
  },
  managedSettingsDir: () => '/Library/Application Support/ClaudeCode',
  // Wie Claude Code selbst und das Agent SDK.
  claudeDir: () => process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude'),
  desktopSessionsDir: () =>
    join(homedir(), 'Library', 'Application Support', 'Claude', 'claude-code-sessions'),
  showInFolderLabel: 'Im Finder zeigen',
  claudeInstallCommand: 'curl -fsSL https://claude.ai/install.sh | bash',
  shortcutModifier: 'metaKey',
  menuShortcut: (key) => `Cmd+${key}`
}

export const platform: Platform = macPlatform
