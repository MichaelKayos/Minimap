import { untilAborted } from '../../shared/util/until-aborted'
import { coveredByConsent, type Occupancy } from '../../shared/sessions/checkout-occupancy'
import { createHash } from 'node:crypto'
import { gitFolder } from '../../shared/git/worktrees'
import type { AbsolutePath } from '../../shared/brands'
import { containsPath, sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Disposable } from '../ports/disposable'
import type { NativeFolders, CheckoutWriter } from '../ports/native-folders'
import type { WorktreeFiles } from '../ports/git-files'

interface Sources extends Pick<WorktreeFiles, 'directoryId' | 'realPath'> {
  previousWriter?: ((path: string) => Promise<boolean>) | undefined
  platform: PathPlatform
  linked(root: string): Promise<string[]>
  reserve(path: string): Disposable | undefined
  occupied(root: AbsolutePath): Promise<(path: string, owner?: CheckoutWriter) => Occupancy>
}

// Nur der Hauptprozess führt einen Schlüssel wieder auf einen frisch geprüften Ordner zurück.
export function createNativeFolders(sources: Sources): NativeFolders {
  type Checkout = { path: AbsolutePath; key: string; identity: string }
  const writers = new Set<{ folder: Checkout; owner: CheckoutWriter }>()
  const writing = (folder: Checkout, owner?: CheckoutWriter) =>
    [...writers].filter(
      ({ folder: other, owner: previous }) =>
        folder.identity === other.identity ||
        sameFolder(other.path, folder.path, sources.platform) ||
        (previous.kind === 'git' && containsPath(other.path, folder.path, sources.platform)) ||
        (owner?.kind === 'git' && containsPath(folder.path, other.path, sources.platform))
    )

  async function identify(root: AbsolutePath, path: string) {
    const real = await sources.realPath(path)
    if (!real || !sameFolder(real, path, sources.platform)) return
    const identity = await sources.directoryId(real)
    if (!identity) return
    const key = createHash('sha256')
      .update(JSON.stringify([root, real, identity]))
      .digest('hex')
    return { key, path: gitFolder(real), identity }
  }
  async function choices(root: AbsolutePath) {
    const main = await identify(root, root)
    if (!main) return []
    const linked = await sources.linked(root)
    const folders = await Promise.all(linked.map((path) => identify(root, path)))
    return [main, ...folders.filter((folder) => folder !== undefined)]
  }
  const busy = { reason: 'busy' } as const
  const missing = { reason: 'missing-folder' } as const
  async function reserve(root: AbsolutePath, folder: Checkout, owner?: CheckoutWriter) {
    if (!owner) return take(root, folder)
    if (owner.kind === 'git') return reserveGit(root, folder, owner)
    const external: Occupancy = (await sources.previousWriter?.(folder.path))
      ? 'blocked'
      : (await sources.occupied(root))(folder.path, owner)
    const previous = writing(folder, owner)
    if (!external && !previous.length) return take(root, folder, owner)
    // Nur bewusste Starts dürfen mit anderen aktiven, beaufsichtigten Schreibern teilen (ADR 0024).
    const shared = previous.every((item) => item.owner.attended && item.owner.canShare?.())
    if (external === 'blocked' || !owner.attended || !shared) return busy
    return take(root, folder, owner)
  }
  async function reserveGit(root: AbsolutePath, folder: Checkout, owner: CheckoutWriter) {
    const occupancy = async () => {
      if (await sources.previousWriter?.(folder.path)) return () => 'blocked' as const
      const current = await sources.occupied(root)
      return () => current(folder.path, owner)
    }
    const external = (await occupancy())()
    const previous = writing(folder, owner)
    const unchanged = (latest: Occupancy) => {
      if (!coveredByConsent(external, latest)) return false
      const active = writing(folder, owner).filter((entry) => entry.owner !== owner)
      if (active.length !== previous.length || !coveredByConsent(latest, external)) return false
      return active.every((item) => previous.includes(item) && item.owner.canShare?.())
    }
    const checkWriters = async () => {
      const current = await occupancy()
      return () => unchanged(current())
    }
    const granted = () => take(root, folder, owner, checkWriters)
    if (!external && !previous.length) return granted()
    if (external === 'blocked' || !owner.confirmGitWrite || !previous.every((item) => item.owner.canShare?.()))
      return busy
    const names = previous.map(({ owner }) => ({ kind: owner.kind, label: owner.label }))
    if (external) for (const label of external.labels) names.push({ kind: 'terminal', label })
    if (!(await owner.confirmGitWrite(folder.path, names))) return busy
    return unchanged((await occupancy())()) ? granted() : busy
  }
  async function take(
    root: AbsolutePath,
    folder: Checkout,
    owner?: CheckoutWriter,
    checkWriters?: () => Promise<() => boolean>
  ) {
    // Nach dem letzten Vergleich ohne weiteres await reservieren. Je Auftrag
    // ein eigener Eintrag, auch nach bewusst bestätigter Überschneidung.
    const signal = owner?.claimSignal
    if (signal?.aborted) return busy
    const lease = sources.reserve(folder.path)
    if (!lease) return busy
    const writer = owner && { folder, owner }
    if (writer) writers.add(writer)
    let held = true
    const dispose = () => {
      if (!held) return
      held = false
      if (writer) writers.delete(writer)
      lease.dispose()
    }
    const checking = identify(root, folder.path)
    const check = signal ? await untilAborted(checking, signal, undefined) : await checking.catch(() => undefined)
    if (check?.key !== folder.key) {
      dispose()
      return missing
    }
    return { value: { key: folder.key, path: folder.path, dispose, ...(checkWriters && { checkWriters }) } }
  }
  return {
    async list(root) {
      const folders = await choices(root)
      if (!folders.length) return { reason: 'missing-folder' }
      const occupied = await sources.occupied(root)
      return {
        value: await Promise.all(
          folders.map(async (folder) => ({
            key: folder.key,
            path: folder.path,
            busy: !!writing(folder).length || !!occupied(folder.path) || !!(await sources.previousWriter?.(folder.path))
          }))
        )
      }
    },
    async claim(root, key, writer, owner = { kind: 'automatic' }) {
      const folder =
        key === undefined ? await identify(root, root) : (await choices(root)).find((item) => item.key === key)
      return folder ? reserve(root, folder, writer ? owner : undefined) : missing
    },
    async claimWriter(root, cwd, owner) {
      const real = await sources.realPath(cwd)
      if (!real) return missing
      const folder = sameFolder(root, real, sources.platform)
        ? await identify(root, root)
        : (await choices(root))
            .filter((item) => containsPath(item.path, real, sources.platform))
            .sort((a, b) => b.path.length - a.path.length)[0]
      return folder ? reserve(root, folder, owner) : missing
    }
  }
}
