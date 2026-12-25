/**
 * Port „Platz eines Ordners in seinem Projekt“ (mehrere-konten/21, D23): Ein Worktree gehört zu seinem Hauptprojekt, wo
 * immer er liegt. Synchron, weil Start, Fortsetzen und Anhängen die Kontoauswahl ohne Warten prüfen. Umgesetzt in
 * `adapters/node-files/project-places.ts`.
 */
export interface ProjectPlaces {
  /**
   * Derselbe Ordner im Hauptprojekt, wenn `path` in einem Worktree liegt, sonst `path` selbst. `undefined`: Der Ordner
   * gehört zu einem Worktree, dessen Projekt sich nicht feststellen lässt.
   */
  counterpart(path: string): string | undefined
}
