/**
 * Wo der Git-Ordner zu einem Ordner liegt, aus den Dateien gelesen, ohne `git`
 * zu starten. Die eine Stelle für den Branch (`git/branch.ts`) und für die
 * lokalen Einstellungen von Claude (`claude-data/settings.ts`). Den Zugriff auf
 * die Dateien liefert der Zusammenbau (Adapter `adapters/node-files/git-files.ts`).
 * Das Suchen selbst braucht kein System; technik/131 zieht es nach `src/shared`.
 */
/** Die Pfadfunktionen, die das Suchen braucht; `node:path` (`path.posix`, `path.win32`) erfüllt sie. */
interface GitPaths {
  join(...parts: string[]): string
  resolve(...parts: string[]): string
  dirname(path: string): string
}

/** Der Zugriff auf die Dateien außerhalb der App. */
export interface GitFiles {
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
const gitdirTarget = (text: string): string | undefined =>
  /^gitdir:[ \t]*(.+?)[ \t\r]*$/m.exec(text)?.[1]

/** Der nächste Ordner mit `.git`, wie bei VS Code von unten nach oben gesucht. */
export async function locateGit(
  start: string,
  files: GitFiles,
  paths: GitPaths
): Promise<GitLocation | undefined> {
  for (let folder = start; ; ) {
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
