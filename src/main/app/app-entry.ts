import type { AppParts } from './app-parts'
import type { AppShell } from '../ports/app-shell'
import type { Disposable } from '../ports/disposable'
import type { AppIpcEvent } from '../ipc/sender'
import type { HeadlessRun } from './headless'
import { localOwner } from './headless'
import { failStart, type StartFailure } from './start-failure'
import { createAppFiles } from '../host'
import { processLog } from '../diagnostics'
import { createLifecycle } from './lifecycle'

type Build = (
  parts: AppParts,
  shell: AppShell<AppIpcEvent>,
  failure: StartFailure,
  headless?: HeadlessRun
) => Disposable

export function appEntry(build: Build) {
  /** Wie `appId` in electron-builder.yml: Taskleiste und Blinken gehören so zum Programm Minimap. */
  const APP_USER_MODEL_ID = 'io.github.michaelkayos.minimap'

  /**
   * Baut den Hauptprozess und startet ihn, sobald die Hülle bereit ist. Einmal je
   * Prozess; der Abbau gibt frei, was der Zusammenbau angemeldet hat.
   */
  function compose(parts: AppParts, shell: AppShell<AppIpcEvent>): Disposable {
    // Vor jedem Fenster und vor allem Weiteren, wie vorher in index.ts.
    if (parts.platform.id === 'win32') shell.setAppUserModelId(APP_USER_MODEL_ID)
    // Nur eine Instanz je Profil: Zwei schrieben dieselben Dateien und öffneten
    // dieselben Sessions doppelt. Der zweite Start endet sofort.
    if (!shell.requestSingleInstance()) {
      shell.exit(0)
      return { dispose() {} }
    }
    const failure: StartFailure = {}
    try {
      return build(parts, shell, failure)
    } catch (error) {
      failStart(error, failure, shell)
      return failure.lifecycle ?? { dispose() {} }
    }
  }

  /** Ohne Fenster gilt die Sperre je Ordner statt der Einzelinstanz je Profil. */
  function composeHeadless(parts: AppParts, shell: AppShell<AppIpcEvent>, run: HeadlessRun): Disposable {
    const failure: StartFailure = {}
    try {
      return build(parts, shell, failure, run)
    } catch (error) {
      failure.log?.error('Autopilot', error)
      failure.lifecycle?.dispose()
      run.failed('unavailable')
      return { dispose() {} }
    }
  }

  return { compose, composeHeadless }
}
export function prepareProcess(
  parts: AppParts,
  shell: AppShell<AppIpcEvent>,
  failure: StartFailure,
  headless?: HeadlessRun
) {
  const { platform } = parts
  // So früh wie möglich: Auch Fehler beim Start landen in der Datei.
  // Vor dem Protokoll: Die Ordner der App kennt sonst nur die Hülle.
  const appFiles = createAppFiles(shell.info())
  // Das eine Protokoll des Prozesses; jeder Teil bekommt es von hier (architecture/80). Jede Zeile auch auf
  // stdout, mit der Kennung der Anfrage, die der Router vergibt; Stufe und Befunde aus dem Katalog (architecture/120).
  const { log, requests, traces } = processLog(
    appFiles.logFolder(),
    parts.env,
    { ...appFiles.info(), platform: platform.id },
    !headless
  )
  failure.log = log
  // Die eine Liste der Ressourcen: Abbau und Beenden entstehen daraus (architecture/89).
  const lifecycle = createLifecycle(log)
  failure.lifecycle = lifecycle
  const { own } = lifecycle
  const locks = parts.autopilotLocks && own(parts.autopilotLocks(appFiles.file('autopilot-locks')))
  const local = headless && localOwner(() => lifecycle.alive)
  if (headless && !locks?.acquire(headless.root)) {
    headless.failed('locked')
    return { locked: true as const, lifecycle }
  }

  return { locked: false as const, local, locks, appFiles, log, requests, traces, lifecycle, own }
}
