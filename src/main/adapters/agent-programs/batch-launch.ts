/**
 * Wie ein Programm von Antigravity startet (cli-aufrufe/07, Q30): direkt, oder unter Windows eine Batch-Datei
 * (`agy.cmd`) über ihr Ziel wie bei Claude (ADR 0007, `chosenProgramLaunch`): eine `.exe` oder ein Skript mit Node,
 * nie über `cmd.exe`. Die Argumente gehen als Liste ans Programm; Zeilenumbrüche, `%`, `&` und `"` in einem Prompt
 * kommen unverändert an. Ein Shim, dessen Ziel sich nicht lesen lässt, startet nicht.
 */
import type { PlatformId } from '../../ports/host-platform'
import { chosenProgramLaunch } from '../platform/win32-launch'

interface ProgramLaunch {
  file: string
  args: string[]
}

const isBatch = (file: string) => /\.(?:cmd|bat)$/i.test(file)
/** Mit Laufwerk oder UNC-Präfix: eine solche Datei gibt es nur unter Windows. */
const isWindowsPath = (file: string) => /^(?:[A-Za-z]:[\\/]|\\\\)/.test(file)

/**
 * Der Start von `file` mit `args`; `undefined`, wenn eine Batch-Datei kein lesbares Ziel hat.
 * `id`: das System; ohne Angabe zeigt der Pfad, ob es Windows ist (die Adapter der Starts kennen die Plattform nicht,
 * ihr Programm kommt aus der Programmsuche).
 */
export function programLaunch(
  file: string,
  args: readonly string[],
  id: PlatformId | undefined = undefined,
  pathValue: string = process.env['PATH'] ?? ''
): ProgramLaunch | undefined {
  const windows = id === undefined ? isWindowsPath(file) : id === 'win32'
  if (!windows || !isBatch(file)) return { file, args: [...args] }
  const target = chosenProgramLaunch(file, pathValue)
  return target && { file: target.file, args: [...target.prefixArgs, ...args] }
}
