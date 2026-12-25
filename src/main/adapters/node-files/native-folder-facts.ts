import { stat } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join } from 'node:path'
import type { AbsolutePath } from '../../../shared/brands'
import { isClaudeInstance } from '../../../shared/accounts/instance'
import { repositoryOf } from '../../../shared/sessions/native-folder-facts'
import type { HostPlatform } from '../../ports/host-platform'
import type { ShellHost } from '../../ports/host-shell'
import type { FolderFactsReader } from '../../ports/native-folder-facts'
import { git } from '../git-cli/publish-access'
import type { GitCall } from '../git-cli/publish-status'

type Host = Pick<HostPlatform, 'runGit'> & {
  /** Der Konfigurationsordner der Instanz; leer: kein Ordner. */
  claudeDir(instanceId: string): string
}

/**
 * Der Ordnername eines Projekts unter `~/.claude/projects/`, wie Claude Code ihn bildet: jedes Zeichen außer
 * Buchstaben und Ziffern wird `-` (`/home/a/b` → `-home-a-b`, `C:\a\b` → `C--a-b`).
 */
export function claudeProjectSlug(path: string): string {
  return path.replace(/[^a-zA-Z0-9]/g, '-')
}

const lines = (text: string | undefined) => (text ?? '').split(/\r?\n/).map((line) => line.trim() || undefined)
const firstLine = (text: string | undefined) => lines(text)[0]

/**
 * Wo Claude Code das Gedächtnis eines Ordners sucht: am Hauptordner des Repositorys (alle Worktrees teilen eines),
 * dann an der Wurzel der Arbeitskopie, ohne Git am Ordner selbst. Die erste vorhandene `MEMORY.md` gilt. Den
 * Hauptordner gibt es nur, wenn der gemeinsame Git-Ordner `.git` heißt; bei einem Bare-Repository mit Worktrees
 * (`repo.git`) wäre sein übergeordneter Ordner ein fremder.
 */
async function memoryCandidates(run: GitCall, cwd: AbsolutePath): Promise<string[]> {
  // Eine Abfrage, zwei Zeilen: der gemeinsame Git-Ordner, dann die Wurzel der Arbeitskopie.
  const [common, top] = lines(
    await run(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir', '--show-toplevel'])
  )
  const main = common && isAbsolute(common) && basename(common) === '.git' ? dirname(common) : undefined
  const roots = [main, top, cwd]
  return [...new Set(roots.filter((root): root is string => !!root))]
}

async function isFile(path: string): Promise<boolean> {
  return stat(path).then(
    (info) => info.isFile(),
    () => false
  )
}

export function nativeFolderFactsReader(host: Host, shell: Pick<ShellHost, 'openPath'>): FolderFactsReader {
  const run = git(host)
  async function memoryFile(provider: string, cwd: AbsolutePath): Promise<string | undefined> {
    const base = host.claudeDir(provider)
    if (!isClaudeInstance(provider) || !base || !isAbsolute(base)) return undefined
    const files = (await memoryCandidates(run, cwd)).map((root) =>
      join(base, 'projects', claudeProjectSlug(root), 'memory', 'MEMORY.md')
    )
    // Alle zugleich prüfen; es gilt die erste vorhandene in der Reihenfolge der Kandidaten.
    const found = await Promise.all(files.map(isFile))
    return files.find((_, index) => found[index])
  }
  // Git und Dateisystem melden Fehler sonst als Wurf: hier werden sie zum Grund.
  return {
    async facts(provider, cwd) {
      try {
        const [remote, memory] = await Promise.all([
          run(cwd, ['remote', 'get-url', 'origin']),
          memoryFile(provider, cwd)
        ])
        const repository = repositoryOf(firstLine(remote))
        return { value: { ...(repository ? { repository } : {}), memory: !!memory } }
      } catch {
        return { reason: 'unavailable' }
      }
    },
    async openMemory(provider, cwd) {
      try {
        const file = await memoryFile(provider, cwd)
        if (!file) return { reason: 'missing' }
        return (await shell.openPath(file)) === null ? { value: true } : { reason: 'unavailable' }
      } catch {
        return { reason: 'unavailable' }
      }
    }
  }
}
