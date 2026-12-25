/**
 * Ein roter Check am Ende eines Laufs (always-on-agents Q7, Q41): Die Vorlagen
 * „Automatisch umsetzen“ und „Bug automatisch beheben“ (eingebaut und
 * Repo-Vorlage) lassen den Orchestrator dann eine Zeile mit diesem Anfang
 * unter `## Comments` schreiben, darunter die Ausgabe. In beiden Sprachen
 * dieselbe Zeile: Der Verlauf (`runs.ts`) erkennt nur sie. Ohne Abhängigkeiten,
 * damit Vorlagen und Verlauf sie teilen.
 */
export const QUESTION_LINE = '**Frage:**'
export const CHECK_RED_LINE = '**Check rot:**'

/** Die Zeile, die der Wächter nach einem Grenzstopp ins Ticket schreibt (laufgrenzen/05), in beiden Sprachen dieselbe. */
export const limitLine = (minutes: number): string => `**An Grenze gestoppt:** Zeit, ${minutes} Minuten`

/** Wie viele Zeilen `**Check rot:**` unter `## Comments` stehen (`Ticket.comments`). */
export function checkRedCount(comments: string): number {
  return markerCount(comments, CHECK_RED_LINE)
}
export function questionCount(comments: string): number {
  return markerCount(comments, QUESTION_LINE)
}
/**
 * Der Text je Zeile `**Frage:**`, vom Anfang bis zur nächsten Leerzeile oder Frage (agent-inbox/13); leer, wenn der
 * Agent nichts dahinter schrieb.
 */
export function questionTexts(comments: string): string[] {
  const texts: string[][] = []
  let current: string[] | undefined
  for (const line of comments.split('\n').map((one) => one.trimEnd())) {
    if (line.trimStart().startsWith(QUESTION_LINE)) {
      current = [line.trimStart().slice(QUESTION_LINE.length).trim()]
      texts.push(current)
    } else if (!line) current = undefined
    else current?.push(line)
  }
  return texts.map((lines) => lines.join('\n').trim())
}
function markerCount(comments: string, marker: string): number {
  return comments.split('\n').filter((line) => line.trimStart().startsWith(marker)).length
}
