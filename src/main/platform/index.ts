/**
 * Baustein „Plattform“: kapselt Login-Shell, Claude-Ordner und Kürzel-Taste.
 * Windows bekommt später eine zweite Umsetzung von `Platform`.
 */
import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

export interface ShellResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface Platform {
  /**
   * Führt einen Befehl in der Login-Shell des Nutzers aus.
   * Ein Exit-Code ungleich 0 ist ein normales Ergebnis. Das Promise schlägt
   * nur fehl, wenn die Shell keinen Exit-Code liefert.
   */
  runInLoginShell(command: string, options?: { cwd?: string }): Promise<ShellResult>
  /** Ordner, in dem Claude Code seine Daten ablegt. */
  claudeDir(): string
  /** Eigenschaft eines Tastatur-Ereignisses, die für Kürzel gilt (Cmd bzw. Strg). */
  shortcutModifier: 'metaKey' | 'ctrlKey'
}

const macPlatform: Platform = {
  runInLoginShell(command, options = {}) {
    return new Promise((resolve, reject) => {
      const child = execFile(
        'zsh',
        ['-l', '-c', command],
        { cwd: options.cwd, maxBuffer: 16 * 1024 * 1024 },
        (error, stdout, stderr) => {
          if (!error) resolve({ stdout, stderr, exitCode: 0 })
          else if (typeof error.code === 'number') resolve({ stdout, stderr, exitCode: error.code })
          else reject(error)
        }
      )
      // Ohne Eingabe: Ein Befehl, der von stdin liest, würde sonst ewig warten.
      child.stdin?.end()
    })
  },
  claudeDir: () => join(homedir(), '.claude'),
  shortcutModifier: 'metaKey'
}

export const platform: Platform = macPlatform
