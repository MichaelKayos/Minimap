/**
 * Wie ein nativer Chat ohne eigenen Titel heißt: der Anfang seiner ersten Nachricht, höchstens ihr erster Absatz. Bei
 * einem Chat aus einer anderen Session steht darunter die Übergabe; sie gehört nicht in den Namen (remote-control/11).
 */
export function nativeName(title: string | undefined, firstPrompt: string | undefined): string | undefined {
  return (
    title ||
    firstPrompt
      ?.trim()
      .split(/\n\s*\n/, 1)[0]
      ?.slice(0, 100)
  )
}
