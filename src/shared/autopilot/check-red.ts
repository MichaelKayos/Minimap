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

/** Wie viele Zeilen `**Check rot:**` unter `## Comments` stehen (`Ticket.comments`). */
export function checkRedCount(comments: string): number {
  return markerCount(comments, CHECK_RED_LINE)
}
export function questionCount(comments: string): number {
  return markerCount(comments, QUESTION_LINE)
}
function markerCount(comments: string, marker: string): number {
  return comments.split('\n').filter((line) => line.trimStart().startsWith(marker)).length
}
