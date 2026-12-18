// Ordner, wie die App und Git sie schreiben (testing/64): Journeys vergleichen Pfade damit, ohne das
// System selbst abzufragen.
import { isWindows } from './shared.mjs'

/** Ein Pfad, wie `git worktree list` und `git -C` ihn schreiben: mit `/`. */
export const gitPath = (path) => path.replaceAll('\\', '/')

/**
 * Der Schlüssel eines Ordners wie `folderKey` in src/shared/path-containment.ts: unter Windows mit `/` und
 * klein, weil das System Ordner dort so vergleicht; sonst der Pfad selbst. Zwei Pfade nennen denselben
 * Ordner, wenn ihre Schlüssel gleich sind.
 */
export const folderKey = (path) => (isWindows ? gitPath(path).toLowerCase() : path)
