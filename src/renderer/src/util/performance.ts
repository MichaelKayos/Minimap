/** User Timing erscheint in einem Chromium-Trace. Nur Namen fester Aktionen. */
export function measureAfterPaint(action: string, start = performance.now()): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      performance.measure(action, { start, end: performance.now() })
      performance.clearMeasures(action)
    })
  })
}

/**
 * Die Zeit vom Beginn des Seitenladens bis zum ersten Bild nach dem Einhängen der
 * Oberfläche. Anders als `measureAfterPaint` bleibt die Messung stehen, damit
 * ein Trace oder `performance.getEntriesByName` sie nachher lesen kann.
 * `onPainted` läuft im selben Augenblick, etwa für die Zeile `start` im Protokoll (performance/03).
 */
export function measureStartup(action: string, onPainted?: () => void): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      performance.measure(action, { start: 0, end: performance.now() })
      onPainted?.()
    })
  })
}
