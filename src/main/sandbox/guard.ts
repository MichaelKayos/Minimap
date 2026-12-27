/**
 * Was vor dem Löschen und dem Behalten einer Sandbox gleich ist (ADR 0048): Ist es eine, arbeitet dort jemand, endet
 * das Eigene, und ist gerade schon etwas anderes mit ihr im Gang.
 */
import { basename, dirname } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { worktreesFolderName } from '../../shared/sandbox/folder-name'
import type { SandboxMarker } from '../../shared/sandbox/marker'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { SandboxFolders } from '../ports/sandbox-folders'
import { folderIn } from './folder-in'
import { linkedWorktrees } from './linked-worktrees'
import type { SandboxPlace } from './place'
import type { Sandboxes } from './sandboxes'
import type { SandboxUse, SandboxWorkers } from './workers'

interface GuardParts {
  files: Pick<EnvironmentFiles, 'readText'>
  folders: Pick<SandboxFolders, 'resolve' | 'kind' | 'names'>
  place: SandboxPlace
  markerOf: Sandboxes['markerOf']
  workers: SandboxWorkers
}

/** Eine geprüfte Sandbox. */
export interface CheckedSandbox {
  id: string
  root: AbsolutePath
  path: AbsolutePath
  /** Der Ordner ihrer Worktrees; es muss ihn nicht geben. */
  worktrees: AbsolutePath
  /** Woran sich zeigt, ob sie noch unverändert ist. */
  firstCommit: string
  marker: SandboxMarker
}

interface Look {
  use: SandboxUse
  reach: AbsolutePath[]
  /** Die Worktrees, die Git verzeichnet; `undefined`: nicht lesbar. */
  linked: AbsolutePath[] | undefined
}

export function createSandboxGuard({ files, folders, place, markerOf, workers }: GuardParts) {
  /** Die Kennungen, an denen gerade ein Löschen oder Behalten arbeitet. */
  const claimed = new Set<string>()

  async function check(asked: AbsolutePath): Promise<CheckedSandbox | { reason: 'outside-root' | 'not-sandbox' }> {
    const [root, path] = await Promise.all([folders.resolve(place.root), folders.resolve(asked)])
    if (root === undefined || path === undefined || dirname(path) !== root) return { reason: 'outside-root' }
    // Ein Verweis auf eine echte Sandbox ist keine: Gelöscht würde sonst ein Ordner, den niemand genannt hat.
    if ((await folders.kind(asked)) !== 'folder') return { reason: 'not-sandbox' }
    const marker = await markerOf(path)
    if (!marker) return { reason: 'not-sandbox' }
    const worktrees = folderIn(root, worktreesFolderName(basename(path)))
    return { id: marker.id, root, path, worktrees, firstCommit: marker.firstCommit, marker }
  }

  /** Alles, was zu ihr gehört: sie selbst, der Ordner ihrer Worktrees und jeder Worktree, den Git verzeichnet. */
  async function reachOf({ path, worktrees }: CheckedSandbox): Promise<Pick<Look, 'reach' | 'linked'>> {
    const linked = await linkedWorktrees(files, folders, path)
    return { reach: [path, worktrees, ...(linked ?? [])], linked }
  }

  /** Eine Session zählt überall dort, wohin die Sandbox reicht. */
  async function look(checked: CheckedSandbox, signal: AbortSignal): Promise<Look> {
    const { reach, linked } = await reachOf(checked)
    // Ohne lesbares Verzeichnis könnte in einem unbekannten Worktree jemand arbeiten.
    return { reach, linked, use: linked ? await workers.look(reach, signal) : 'foreign' }
  }

  /**
   * Beendet Eigenes und sieht dann noch einmal nach; der Grund, wenn noch etwas läuft oder Fremdes da ist. Lief nichts,
   * genügt der eine Blick: Jeder fragt alle Anbieter und dauert Sekunden.
   */
  async function freed(checked: CheckedSandbox, signal: AbortSignal): Promise<'foreign-writer' | 'busy' | undefined> {
    const { reach, linked } = await reachOf(checked)
    const ended = linked ? await workers.release(reach, signal) : 'foreign'
    if (ended === 'foreign') return 'foreign-writer'
    // Reicht die Zeit nicht mehr zum Nachsehen, lag es am Beenden, nicht an Fremdem.
    if (signal.aborted) return 'busy'
    if (ended === 'free') return undefined
    const { use: after } = await look(checked, signal)
    if (after === 'foreign') return signal.aborted ? 'busy' : 'foreign-writer'
    return ended === 'ended' && after === 'free' ? undefined : 'busy'
  }

  /** Direkt vor dem Umbenennen: der Grund, wenn dort nicht mehr dieselbe Sandbox liegt. */
  async function recheck(
    asked: AbsolutePath,
    checked: CheckedSandbox
  ): Promise<'outside-root' | 'not-sandbox' | 'failed' | undefined> {
    const again = await check(asked)
    if ('reason' in again) return again.reason
    return again.path === checked.path ? undefined : 'failed'
  }

  return {
    check,
    recheck,
    reachOf,
    look,
    freed,
    /** Führt `work` aus, wenn sonst nichts mit dieser Sandbox im Gang ist; sonst `busy`. */
    async alone<T>(id: string, work: () => Promise<T>): Promise<T | { reason: 'busy' }> {
      if (claimed.has(id)) return { reason: 'busy' }
      claimed.add(id)
      try {
        return await work()
      } finally {
        claimed.delete(id)
      }
    }
  }
}

export type SandboxGuard = ReturnType<typeof createSandboxGuard>
