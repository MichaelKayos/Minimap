import { folderLog } from '../diagnostics'
import type { AppShell } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'

/** Was ein Fehler beim Start braucht; füllt sich, während der Zusammenbau läuft. */
export interface StartFailure {
  log?: Pick<Logger, 'error'>
  /** Die Meldung im Dialog, sobald es ihn gibt. */
  report?: (reason: string) => void
  lifecycle?: Disposable
}

/**
 * Ein Fehler beim Start (app-rahmen/37): protokollieren, melden, abbauen, mit 1
 * enden. Sonst bliebe ein Prozess ohne Fenster zurück, der die Instanz hält.
 * Vor dem Protokoll steht der Fehler nur auf der Konsole, vor den Dialogen
 * kommt keine Meldung.
 */
export function failStart(error: unknown, at: StartFailure, shell: Pick<AppShell, 'exit'>): void {
  const log = at.log ?? folderLog(undefined)
  log.error('Start der App', error)
  try {
    at.report?.(error instanceof Error ? error.message : String(error))
  } finally {
    at.lifecycle?.dispose()
    shell.exit(1)
  }
}
