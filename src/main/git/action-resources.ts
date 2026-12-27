/** Eine Wirkung je Arbeitskopie. Solange die Leiste nur Hauptordner
 * unterstützt (I12), reservieren wir vorsichtshalber auch das Git-Verzeichnis. */
import type path from 'node:path'
import { locateGit } from '../../shared/git/git-location'
import { isWorktreeGitDir } from '../../shared/git/repo-path'
import { folderKey, type PathPlatform } from '../../shared/path-containment'
import type { GitFiles } from '../ports/git-files'
import type { GitCli } from '../ports/git-cli'

export interface Resources {
  gitDir: string
  root: string
  checkout: string
  repository: string
}

export function actionResources(files: GitFiles, paths: path.PlatformPath, platform: PathPlatform) {
  const busy = new Set<string>()

  /** Der Dateiadapter liefert echte Ordner und stabile Identitäten. Rein virtuelle
   * Dateibäume ohne diese beiden Operationen haben nur ihre plattformeigenen Pfade. */
  async function identify(folder: string) {
    if (!files.realPath && !files.directoryId) return { folder, key: folderKey(folder, platform) }
    const real = await files.realPath?.(folder)
    const key = real && (await files.directoryId?.(real))
    return key && real ? { folder: real, key } : undefined
  }

  async function resolve(folder: string): Promise<Resources | 'missing' | 'worktree' | 'refused'> {
    const found = await locateGit(folder, files, paths)
    if (!found) return 'missing'
    if (!found.gitDir) return 'refused'
    if (isWorktreeGitDir(found.gitDir)) return 'worktree'
    const [root, git] = await Promise.all([identify(found.folder), identify(found.gitDir)])
    if (!root || !git) return 'refused'
    if (isWorktreeGitDir(git.folder)) return 'worktree'
    // Auch ein anders benanntes verknüpftes Arbeitsverzeichnis kann seinen
    // gemeinsamen Speicher über commondir beziehen. Solche Ziele sind nicht freigegeben.
    if (await files.kind(paths.join(git.folder, 'commondir'))) return 'worktree'
    return { root: root.folder, gitDir: git.folder, checkout: root.key, repository: git.key }
  }

  function occupied(target: Resources) {
    return busy.has(target.checkout) || busy.has(target.repository)
  }

  return {
    resolve,
    occupied,
    async matches(
      folder: string,
      target: Resources,
      cli: Pick<GitCli, 'effectiveRoot'>,
      checkWriters?: () => Promise<() => boolean>
    ) {
      // Die .git-Suche allein erkennt keine Umleitung durch lokale, globale
      // oder eingebundene Konfiguration. Die Abfrage selbst bleibt unbewacht,
      // sonst ruft die Startkontrolle sich über den Git-Port erneut auf.
      const answer = await cli.effectiveRoot(target.root)
      if ('reason' in answer || answer.exitCode !== 0) return false
      const actual = answer.stdout.replace(/\r?\n$/, '')
      if (!paths.isAbsolute(actual) || /[\r\n\ufffd]/.test(actual)) return false
      // Die Sitzungsliste kann auf E/A warten. Erst danach die physischen
      // Verzeichnisse vergleichen und die Teilbarkeit ohne weitere Pause prüfen.
      const allowed = await checkWriters?.()
      if ((await identify(actual))?.key !== target.checkout) return false
      const now = await resolve(folder)
      return (
        typeof now !== 'string' &&
        now.root === target.root &&
        now.checkout === target.checkout &&
        now.repository === target.repository &&
        (!allowed || allowed())
      )
    },
    reserve(target: Resources) {
      if (occupied(target)) return undefined
      busy.add(target.checkout)
      busy.add(target.repository)
      return () => {
        busy.delete(target.checkout)
        busy.delete(target.repository)
      }
    }
  }
}
