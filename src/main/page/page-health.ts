/**
 * Eine Oberfläche, die abstürzt, hängt oder nicht lädt, bleibt nicht als leeres
 * oder stummes Fenster stehen (A15, technik/182): Die App protokolliert es und
 * fragt über dem Fenster, ob sie neu laden soll. Die Sessions laufen im
 * Hauptprozess und in Claude Code weiter; nach dem Neuladen hängen sich die
 * Terminals wieder an.
 */
import type { WindowPage } from '../ports/app-windows'

/** Was die Wache von der Seite eines Fensters braucht; die Ereignisse stehen im Port. */
type WatchedPage = Pick<WindowPage, 'on' | 'reload' | 'isDestroyed'>

interface HealthLog {
  error(operation: string, error: unknown): void
  info(operation: string, details: Record<string, unknown>): void
}

/** Was mit der Seite ist: abgestürzt, hängt, oder ihr Laden ist gescheitert. */
export type PageTrouble = 'crashed' | 'unresponsive' | 'load-failed'

/** Die Antwort der Rückfrage; `wait` lässt die Seite, wie sie ist. */
export type TroubleAnswer = 'reload' | 'close' | 'wait'

/** Abgebrochen statt gescheitert, etwa wenn die Seite während des Ladens neu lädt (`net::ERR_ABORTED`). */
const ABORTED = -3

export function watchPageHealth(
  page: WatchedPage,
  ask: (trouble: PageTrouble) => Promise<TroubleAnswer>,
  close: () => void,
  log: HealthLog
): void {
  /** Höchstens eine Rückfrage je Seite: Eine hängende Seite meldet sich sonst wieder, während die Frage offen ist. */
  let asking = false

  function offerReload(trouble: PageTrouble): void {
    if (asking) return
    asking = true
    void ask(trouble)
      .then(
        (answer) => {
          if (page.isDestroyed()) return
          if (answer === 'reload') page.reload()
          else if (answer === 'close') close()
        },
        (error: unknown) => log.error('Nach dem Zustand der Oberfläche fragen', error)
      )
      .finally(() => (asking = false))
  }

  page.on('render-process-gone', (_event, { reason, exitCode }) => {
    // Gewollt beendet, etwa beim Schließen des Fensters.
    if (reason === 'clean-exit') return
    log.error('Oberfläche abgestürzt', new Error(`${reason} (${exitCode})`))
    offerReload('crashed')
  })
  page.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === ABORTED) return
    log.error('Oberfläche laden', new Error(`${errorDescription} (${errorCode}) ${validatedURL}`))
    offerReload('load-failed')
  })
  page.on('unresponsive', () => {
    log.error('Oberfläche reagiert nicht', new Error('unresponsive'))
    offerReload('unresponsive')
  })
  page.on('responsive', () => log.info('Oberfläche reagiert wieder', {}))
}
