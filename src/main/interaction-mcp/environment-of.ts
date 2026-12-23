/**
 * Zu welcher Umgebung ein Lauf gehört (agent-driven-interactions/02, Q75): der
 * Ordner der Umgebung, einer ihrer Worktrees oder ein Unterordner davon, in
 * jeder Schreibung, die das System als denselben Ordner liest (`cwdMatches`).
 * Liegt der Arbeitsordner in mehreren, gilt die mit dem nächsten Ordner. Das
 * Fenster (`ipc/routes/interactions.ts`) vergleicht danach nur noch die
 * Umgebung selbst (`sameFolder`).
 */
import type { AbsolutePath } from '../../shared/brands'
import { cwdMatches, sameFolder, type PathPlatform } from '../../shared/path-containment'

export interface RunPlaces {
  /** Die Umgebungen, die die App kennt, mit dem Pfad, unter dem sie sie öffnet. */
  environments: readonly AbsolutePath[]
  /** Die Worktrees einer Umgebung. */
  rootsOf(environmentPath: AbsolutePath): readonly string[]
}

/** Wie weit ein Ordner unten liegt: Zahl seiner Namen, ohne leere. */
const depthOf = (path: string): number => path.split(/[\\/]/).filter(Boolean).length

/** Der Pfad der Umgebung, wie die App sie kennt; `undefined`, wenn der Ordner zu keiner gehört. */
export function environmentOfRun(
  cwd: AbsolutePath,
  places: RunPlaces,
  platform: PathPlatform
): AbsolutePath | undefined {
  let best: { environment: AbsolutePath; depth: number } | undefined
  const seen: AbsolutePath[] = []
  for (const environment of places.environments) {
    if (seen.some((known) => sameFolder(known, environment, platform))) continue
    seen.push(environment)
    for (const root of [environment, ...places.rootsOf(environment)]) {
      const depth = depthOf(root)
      if (cwdMatches(root, cwd, platform) && (!best || depth > best.depth)) best = { environment, depth }
    }
  }
  return best?.environment
}
