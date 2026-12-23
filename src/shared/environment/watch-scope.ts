/**
 * Was der Wächter je offener Umgebung sieht (`main/environment/environment-watch.ts`, `files.changed`): den Ordner der
 * Umgebung bis zur Tiefe `ENVIRONMENT_DEPTH`, ohne die Ordner `ENVIRONMENT_SKIP` samt Inhalt. Workflow-Auslöser auf
 * Dateien (architecture/129) prüfen damit, ob ihr Pfad je ein Ereignis bekommt.
 */

/** So tief beobachtet der Wächter: Tiefe 0 sind die Einträge direkt im Ordner der Umgebung. */
export const ENVIRONMENT_DEPTH = 7

/** Diese Ordner beobachtet er in keiner Tiefe. */
export const ENVIRONMENT_SKIP: readonly string[] = ['.git', 'node_modules', '.claude', '.minimap']

/** Ob der Wächter Änderungen am Eintrag `path` (relativ, mit `/`) meldet. */
export function watchedEntry(path: string): boolean {
  const names = path.split('/')
  return names.length <= ENVIRONMENT_DEPTH + 1 && !names.some((name) => ENVIRONMENT_SKIP.includes(name))
}
