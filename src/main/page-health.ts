/**
 * Eine abgestürzte Oberfläche bleibt nicht als leeres Fenster stehen (A15):
 * Die App protokolliert den Absturz und fragt über dem Fenster, ob sie neu
 * laden soll. Die Sessions laufen im Hauptprozess und in Claude Code weiter;
 * nach dem Neuladen hängen sich die Terminals wieder an.
 */
export interface WatchedPage {
  on(
    event: 'render-process-gone',
    listener: (event: unknown, details: { reason: string; exitCode: number }) => void
  ): unknown
  on(event: 'unresponsive' | 'responsive', listener: () => void): unknown
  reload(): void
  isDestroyed(): boolean
}

export interface HealthLog {
  error(operation: string, error: unknown): void
  info(operation: string, details: Record<string, unknown>): void
}

export function watchPageHealth(
  page: WatchedPage,
  ask: () => Promise<'reload' | 'close'>,
  close: () => void,
  log: HealthLog
): void {
  page.on('render-process-gone', (_event, { reason, exitCode }) => {
    // Gewollt beendet, etwa beim Schließen des Fensters.
    if (reason === 'clean-exit') return
    log.error('Oberfläche abgestürzt', new Error(`${reason} (${exitCode})`))
    void ask().then(
      (answer) => {
        if (page.isDestroyed()) return
        if (answer === 'reload') page.reload()
        else close()
      },
      (error: unknown) => log.error('Nach dem Absturz fragen', error)
    )
  })
  page.on('unresponsive', () => log.error('Oberfläche reagiert nicht', new Error('unresponsive')))
  page.on('responsive', () => log.info('Oberfläche reagiert wieder', {}))
}
