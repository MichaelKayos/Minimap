/**
 * Eine Abfrage für alle, die kurz nacheinander fragen. Sie beginnt erst nach `waitMs`: Jeder bekommt so eine Antwort, die
 * nach seiner Frage begann, nie eine ältere.
 */
export function gathered<T>(run: () => Promise<T>, waitMs: number): () => Promise<T> {
  let next: Promise<T> | undefined
  return () =>
    (next ??= new Promise<void>((resolve) => setTimeout(resolve, waitMs)).then(() => {
      next = undefined
      return run()
    }))
}
