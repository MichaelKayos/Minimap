/**
 * Wie viele Zeichen ein Werkzeug in einem Agenten-Turn antworten darf (agent-inbox/61). Ollama verdichtet nicht: Eine
 * einzige Datei könnte das Fenster eines lokalen Modells füllen und den Turn beenden. Darum bekommt ein Ergebnis einen
 * Anteil von `num_ctx` und nie mehr als die Hälfte dessen, was noch frei ist; der Hinweis am Ende nennt, wo es weitergeht.
 */
import { WINDOW_FULL } from './run'

/** Ein Ergebnis bekommt höchstens dieses Stück des Fensters. */
const SHARE = 0.25
/** Vorsichtig gerechnet: Quelltext mit Zeilennummern hat etwa drei Zeichen je Token. */
const CHARS_PER_TOKEN = 2.5
/** So viel bekommt es immer, sonst käme das Modell nicht weiter. */
const LEAST_CHARS = 400

export function resultBudget(contextLength: number) {
  let used = 0
  let given = 0
  return {
    /** Was der Server nach einer Antwort als gefüllt meldet; die Ergebnisse davor sind darin enthalten. */
    measured(tokens: number): void {
      used = tokens
      given = 0
    },
    gave(chars: number): void {
      given += chars
    },
    most(): number {
      const free = contextLength * WINDOW_FULL - used - given / CHARS_PER_TOKEN
      return Math.max(LEAST_CHARS, Math.floor(Math.min(contextLength * SHARE, free / 2) * CHARS_PER_TOKEN))
    }
  }
}
export type ResultBudget = ReturnType<typeof resultBudget>
