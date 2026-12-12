/**
 * Die offenen Starts eines Prozesses mit ihren Ordnern (worktree-management/11),
 * aus `terminals.ts` gelöst: Ein Start in einem vorhandenen Worktree nennt
 * dessen Pfad, ein neuer Worktree erst den Ordner, in dem er entsteht, und
 * später (`hold`) seinen eigenen.
 */
import { cwdMatches, type PathPlatform } from '../../shared/path-containment'

export function createOpenStarts() {
  const open = new Map<number, { folders: readonly string[]; platform: PathPlatform }>()
  return {
    add(start: number, folders: readonly string[], platform: PathPlatform): void {
      open.set(start, { folders, platform })
    },
    end(start: number): void {
      open.delete(start)
    },
    /** Ein Ordner, den der Start erst später kennt, etwa der eines neuen Worktrees; ab dann zählt er. */
    hold(start: number, folder: string): void {
      const one = open.get(start)
      if (one) open.set(start, { ...one, folders: [...one.folders, folder] })
    },
    /** Ob gerade ein Start in `folder` oder darunter läuft. */
    isStartingIn(folder: string): boolean {
      return [...open.values()].some((one) => one.folders.some((at) => cwdMatches(folder, at, one.platform)))
    }
  }
}
