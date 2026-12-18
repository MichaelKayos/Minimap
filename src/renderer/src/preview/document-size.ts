/** Die Reaktion kann die Größe selbst ändern, etwa durch eine andere Aufteilung.
 * Darum alle Meldungen eines Bildes sammeln und erst im nächsten messen. */
export function observeDocumentSize(measure: () => void, ...elements: Element[]) {
  let frame: number | undefined
  const observer = new ResizeObserver(() => {
    frame ??= requestAnimationFrame(() => {
      frame = undefined
      measure()
    })
  })
  for (const element of elements) observer.observe(element)
  return () => {
    observer.disconnect()
    if (frame !== undefined) cancelAnimationFrame(frame)
  }
}
