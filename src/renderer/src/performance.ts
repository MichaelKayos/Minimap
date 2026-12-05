/** User Timing erscheint in einem Chromium-Trace. Nur Namen fester Aktionen. */
export function measureAfterPaint(action: string, start = performance.now()): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      performance.measure(action, { start, end: performance.now() })
      performance.clearMeasures(action)
    })
  })
}
