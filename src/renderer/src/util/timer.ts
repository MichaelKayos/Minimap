/**
 * Ein Zeitgeber, den die Rückgabe abbricht: das `setTimer` der Abläufe, die ihn in Tests durch
 * einen eigenen ersetzen (`createCanvasDocument`, `createTextEdit`).
 */
export function cancelableTimer(fn: () => void, ms: number): () => void {
  const id = setTimeout(fn, ms)
  return () => clearTimeout(id)
}
