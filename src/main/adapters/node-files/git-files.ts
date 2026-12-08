/**
 * Wo der Git-Ordner zu einem Ordner liegt, aus den Dateien gelesen, ohne `git`
 * zu starten. Die eine Stelle für den Branch (`git/branch.ts`) und für die
 * lokalen Einstellungen von Claude (`claude-data/settings.ts`).
 */
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

/** Der Zugriff auf die Dateien außerhalb der App. */
export interface GitFiles {
  /** Ist der Pfad ein Ordner, eine Datei oder gibt es ihn nicht (oder nicht lesbar)? */
  kind(path: string): Promise<'directory' | 'file' | undefined>
  /** Der Text der Datei, oder nichts, wenn sie sich nicht lesen lässt. */
  readText(path: string): Promise<string | undefined>
}

export const nodeGitFiles: GitFiles = {
  async kind(entry) {
    try {
      const info = await stat(entry)
      return info.isDirectory() ? 'directory' : info.isFile() ? 'file' : undefined
    } catch {
      return undefined
    }
  },
  async readText(file) {
    try {
      // Nie größer als ein paar Zeilen. Mehr ist kein `HEAD` und keine `.git`-Datei.
      return (await readFile(file, 'utf8')).slice(0, 4096)
    } catch {
      return undefined
    }
  }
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
  files: GitFiles = nodeGitFiles,
  paths: path.PlatformPath = path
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
