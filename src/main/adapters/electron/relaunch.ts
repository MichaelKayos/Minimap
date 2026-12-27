/**
 * Neu starten mit oder ohne Erweiterungen von Nutzern (erweiterungen/12, Q23): merkt sich den neuen Start bei
 * Electron (`app.relaunch`); er beginnt erst, wenn die App über den Ablauf zum Beenden endet.
 */
import { app } from 'electron'
import { SAFE_MODE_SWITCH } from '../../../shared/extension-api/host-process'

/** Die Argumente des neuen Starts: dieselben, mit oder ohne den Schalter für den abgesicherten Start. */
export function relaunchArgs(argv: readonly string[], safeMode: boolean): string[] {
  const kept = argv.slice(1).filter((arg) => arg !== SAFE_MODE_SWITCH)
  return safeMode ? [...kept, SAFE_MODE_SWITCH] : kept
}

export function relaunchApp(safeMode: boolean): void {
  app.relaunch({ args: relaunchArgs(process.argv, safeMode) })
}
