/**
 * Die Arbeitskopie zu einem Ordner und der Ordner zu einer Arbeitskopie (architecture/131, 132, 127), aus den Dateien
 * des Git-Ordners, ohne `git` zu starten. Die eine Ableitung für `git.*`, `worktrees.*` und `api.git.state`: Die
 * Kennung ist `''` für den Hauptordner, sonst der Name des Worktrees unter `.git/worktrees/<name>`
 * (`checkoutIdOf`). So treffen sich die Ereignisse beider Erweiterungen und die Lesefunktion auf derselben Kennung.
 */
import path from 'node:path'
import { checkoutIdOf } from '../../shared/git/checkout-facts'
import { gitCommonDirOf, locateGit, type GitFacts } from '../../shared/git/git-location'

type Paths = Pick<path.PlatformPath, 'join' | 'resolve' | 'dirname' | 'basename'>

const found = (folder: string, files: GitFacts, paths: Paths) => locateGit(folder, files, paths).catch(() => undefined)

/**
 * Die Kennung der Arbeitskopie, die genau `folder` ist; nichts, wenn `folder` selbst kein `.git` trägt (ein Ordner
 * darunter zählt nicht) oder es sich nicht lesen lässt.
 */
export async function checkoutIdOfFolder(
  folder: string,
  files: GitFacts,
  paths: Paths = path
): Promise<string | undefined> {
  const location = await found(folder, files, paths)
  return location?.gitDir && location.folder === folder ? checkoutIdOf(location.gitDir) : undefined
}

/**
 * Die Kennung eines verknüpften Worktrees der Umgebung `environment`. Fehlt sein Ordner schon, nennt sie der
 * Git-Ordner des Repositorys weiter, solange Git den Eintrag führt: `worktrees/<Name des Ordners>/gitdir` zeigt
 * dann noch auf `<folder>/.git`. Sonst nichts.
 */
export async function checkoutIdOfWorktree(
  environment: string,
  folder: string,
  files: GitFacts,
  paths: Paths = path
): Promise<string | undefined> {
  const own = await checkoutIdOfFolder(folder, files, paths)
  if (own !== undefined) return own
  const repository = await found(environment, files, paths)
  const common = repository && (await gitCommonDirOf(repository, files, paths))
  if (!common) return undefined
  const name = paths.basename(folder)
  const admin = paths.join(common, 'worktrees', name)
  const back = (await files.readText(paths.join(admin, 'gitdir')))?.trim()
  return back && paths.resolve(admin, back) === paths.resolve(folder, '.git') ? name : undefined
}

/** Wo eine Arbeitskopie liegt, oder warum nicht. */
type CheckoutFolder =
  | { folder: string; checkout: string }
  | { reason: 'not-a-repository' }
  | { reason: 'unknown-checkout' }

/**
 * Der Ordner der Arbeitskopie `checkout` des Repositorys der Umgebung. Ohne `checkout` die Umgebung selbst, mit ihrer
 * Kennung (`''` im Hauptordner, der Name, wenn die Umgebung ein verknüpfter Worktree ist). `''` ist der Hauptordner
 * des Repositorys, ein Name der Worktree, auf den `worktrees/<name>/gitdir` zeigt. Der Ordner kann außerhalb der
 * Umgebung liegen; er bleibt hier, nach außen geht nur die Kennung.
 */
export async function folderOfCheckout(
  environment: string,
  checkout: string | undefined,
  files: GitFacts,
  paths: Paths = path
): Promise<CheckoutFolder> {
  const repository = await found(environment, files, paths)
  if (!repository?.gitDir) return { reason: 'not-a-repository' }
  const own = checkoutIdOf(repository.gitDir)
  if (checkout === undefined || checkout === own) return { folder: environment, checkout: own }
  const common = await gitCommonDirOf(repository, files, paths)
  if (!common) return { reason: 'not-a-repository' }
  if (checkout === '') {
    // Der Hauptordner trägt den gemeinsamen Git-Ordner als `.git`; ein Repository ohne Arbeitskopie hat keinen.
    return paths.basename(common) === '.git'
      ? { folder: paths.dirname(common), checkout }
      : { reason: 'unknown-checkout' }
  }
  const admin = paths.join(common, 'worktrees', checkout)
  const back = (await files.readText(paths.join(admin, 'gitdir')))?.trim()
  return back ? { folder: paths.dirname(paths.resolve(admin, back)), checkout } : { reason: 'unknown-checkout' }
}
