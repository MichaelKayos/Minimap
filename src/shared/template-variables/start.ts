/**
 * Der Schritt jedes Starts im Hauptprozess (cli-aufrufe/36): setzt ein, was
 * die Sitzungsvorlage stehen ließ, weil erst der Start es kennt: Worktree,
 * Branch und Basis (im Worktree die seinen, sonst aus Git), Projekt, Umgebung,
 * Datum, Sprache, Anbieter und Modell.
 */
import { substitute } from './substitute'
import type { TemplateContext } from './types'

/**
 * Setzt die Variablen des Starts ein; ohne Wert leer. Andere Platzhalter
 * bleiben stehen. Leerraum am Zeilenende fällt weg, sobald eine Variable
 * stand (Regel aus `fillWorktreePlaceholders`); ein Text ohne sie bleibt, wie er ist.
 */
export function fillStartPlaceholders(text: string, context: TemplateContext): string {
  const filled = substitute(text, 'start', context)
  return filled.used.length ? filled.text.replace(/[ \t]+$/gm, '') : text
}

/** Nennt der Text Branch oder Basis? Nur dann liest der Start Git. */
export function startNeedsGit(text: string): boolean {
  return substitute(text, 'start', {}).used.some((id) => id === 'branch' || id === 'base')
}
