/**
 * Wo der Git-Ordner zu einem Ordner liegt und was in `HEAD` steht, aus den
 * Dateien gelesen, ohne `git` zu starten. Die Entscheidungen liegen hier; die
 * Adapter liefern nur rohe Fakten (Art eines Pfads, Text einer Datei). Die eine
 * Stelle für den Branch (`main/git/branch.ts`) und für die lokalen Einstellungen
 * von Claude (`main/adapters/claude-data/settings.ts`).
 */

/** Die Pfadfunktionen, die das Suchen braucht; `node:path` (`path.posix`, `path.win32`) erfüllt sie. */
interface GitPaths {
  join(...parts: string[]): string
  resolve(...parts: string[]): string
  dirname(path: string): string
}

/** Rohe Fakten über Dateien außerhalb der App (Port `GitFiles`). */
export interface GitFacts {
  /** Ist der Pfad ein Ordner, eine Datei oder gibt es ihn nicht (oder nicht lesbar)? */
  kind(path: string): Promise<'directory' | 'file' | undefined>
  /** Der Text der Datei, oder nichts, wenn sie sich nicht lesen lässt. */
  readText(path: string): Promise<string | undefined>
}

/** Der Ordner mit `.git` und der Git-Ordner, auf den es zeigt. */
interface GitLocation {
  folder: string
  /** Fehlt, wenn `.git` eine Datei ohne lesbares `gitdir:` ist. */
  gitDir: string | undefined
}

/**
 * Das Ziel aus einer `.git`-Datei. Nur Leerzeichen und Tabulatoren trennen;
 * steht nach `gitdir:` gleich das Zeilenende, gibt es kein Ziel.
 */
export const gitdirTarget = (text: string): string | undefined => /^gitdir:[ \t]*(.+?)[ \t\r]*$/m.exec(text)?.[1]

/** Der nächste Ordner mit `.git`, wie bei VS Code von unten nach oben gesucht. */
export async function locateGit(start: string, files: GitFacts, paths: GitPaths): Promise<GitLocation | undefined> {
  for (let folder = start; ;) {
    const dotGit = paths.join(folder, '.git')
    const kind = await files.kind(dotGit)
    if (kind === 'directory') return { folder, gitDir: dotGit }
    if (kind === 'file') {
      // Worktree oder Submodul: „gitdir: <Pfad>“, auch relativ zu diesem Ordner.
      const target = gitdirTarget((await files.readText(dotGit)) ?? '')
      return { folder, gitDir: target ? paths.resolve(folder, target) : undefined }
    }
    const parent = paths.dirname(folder)
    if (parent === folder) return undefined
    folder = parent
  }
}

/**
 * Der gemeinsame Git-Ordner eines Funds (wie `git rev-parse --git-common-dir`): In einem Worktree nennt die Datei
 * `commondir` im Git-Ordner den des Haupt-Checkouts, oft relativ; sonst ist es der Git-Ordner selbst. Zwei Ordner mit
 * demselben gemeinsamen Git-Ordner sind Checkouts desselben Repositorys. Ohne Git-Ordner nichts.
 */
export async function gitCommonDirOf(
  found: GitLocation,
  files: GitFacts,
  paths: GitPaths
): Promise<string | undefined> {
  if (found.gitDir === undefined) return undefined
  const common = (await files.readText(paths.join(found.gitDir, 'commondir')))?.trim()
  return common ? paths.resolve(found.gitDir, common) : found.gitDir
}

const HEADS = 'refs/heads/'
const HASH = /^[0-9a-f]{40}([0-9a-f]{24})?$/i
const SHORT_HASH_LENGTH = 7

/**
 * Der Branch aus dem Text von `HEAD`; ohne ausgecheckten Branch der kurze
 * Commit-Hash, sonst nichts.
 */
export function branchFromHead(text: string): string | undefined {
  const head = text.trim()
  if (!head) return undefined
  const ref = head.match(/^ref:[ \t]*(.+)$/)?.[1]?.trim()
  if (ref) {
    const name = ref.startsWith(HEADS) ? ref.slice(HEADS.length) : ref
    return name || undefined
  }
  return HASH.test(head) ? head.slice(0, SHORT_HASH_LENGTH) : undefined
}

/** Ist der Text ein voller Commit-Hash (SHA-1 oder SHA-256)? */
export const isCommitHash = (text: string): boolean => HASH.test(text)

/** Die Datei einer losen Referenz wie `refs/heads/main` unter einem Git-Ordner. */
export const looseRefPath = (gitDir: string, ref: string, paths: Pick<GitPaths, 'join'>): string =>
  paths.join(gitDir, ...ref.split('/'))

/**
 * Der Commit zu `ref` aus dem Text von `packed-refs`: Zeilen „<Hash> <Referenz>“. Kommentare und
 * die abgeleiteten `^`-Zeilen zählen nicht; ohne gültigen Hash gibt es nichts.
 */
export function packedRefHash(text: string, ref: string): string | undefined {
  for (const line of text.split(/\r?\n/)) {
    const [hash, name] = line.trim().split(' ')
    if (name === ref && hash && HASH.test(hash)) return hash
  }
  return undefined
}

/**
 * Die Wurzel des Repositorys zu einem Fund: In einem Worktree ist `.git` eine
 * Datei, die nach `<Wurzel><sep>.git<sep>worktrees<sep>…` zeigt; dann gilt die
 * Wurzel des Haupt-Checkouts, sonst der Ordner mit `.git`. `sep` ist der Pfadtrenner des Systems.
 */
export function repositoryRootOf(found: GitLocation, sep: string): string {
  const marker = `${sep}.git${sep}worktrees${sep}`
  const gitDir = found.gitDir ?? ''
  const at = gitDir.indexOf(marker)
  return at < 0 ? found.folder : gitDir.slice(0, at)
}
