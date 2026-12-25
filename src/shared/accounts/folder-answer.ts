/**
 * Ein Kontoordner, der nicht antwortet (mehrere-konten/03), etwa auf einem weggebrochenen Netzlaufwerk: Dort endet ein
 * Dateizugriff nie und hält einen Platz der wenigen, die Node hat. Er gilt nach kurzer Zeit wie ein nicht lesbarer,
 * damit die übrigen Konten weiterlaufen, und bekommt bis zu seiner Antwort keinen neuen Zugriff.
 */

/** So lange darf ein Kontoordner auf eine einfache Frage schweigen. */
export const FOLDER_ANSWER_MS = 5_000

/** Das Ergebnis, wenn es rechtzeitig kommt, sonst `undefined`; die Arbeit selbst läuft weiter. */
export async function inTime<T>(work: Promise<T>): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), FOLDER_ANSWER_MS)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

type Look = { found: true } | { error: unknown }

/** `look`: ein Blick in den Ordner; wirft, wenn er nicht lesbar ist. Höchstens einer läuft zugleich. */
export function folderProbe(look: () => Promise<void>) {
  let pending: Promise<Look> | undefined
  let silent = false

  /** Der laufende Blick oder ein neuer, ohne Grenze. */
  function answered(): Promise<Look> {
    pending ??= look()
      .then(
        (): Look => ({ found: true }),
        (error: unknown): Look => ({ error })
      )
      .finally(() => {
        pending = undefined
        silent = false
      })
    return pending
  }
  return {
    answered,
    /** `undefined`: Er schweigt; nach dem ersten Mal sofort, bis er antwortet. */
    async ask(): Promise<Look | undefined> {
      const answer = answered()
      if (silent) return undefined
      const found = await inTime(answer)
      if (!found) silent = true
      return found
    },
    isSilent: () => silent
  }
}
