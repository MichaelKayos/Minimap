/**
 * Pfade aus der Oberfläche auflösen und prüfen, dass sie in der Umgebung
 * liegen (architecture/37): die eine Stelle dafür, mit `node:fs`. Vorher gab es
 * sieben Varianten (`explorer/entries`, `explorer/save`, `explorer/canvas-file`,
 * `explorer/delete`, `folders`, `workflow/read`, `workflow/write`; heute
 * `environment/folders` und `workflow/write-*`).
 *
 * Die Prüfung ist `containsPath` nach den Regeln des Systems, nie der
 * nachsichtige `cwdMatches`.
 */
import { lstat, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { absolutePath, entryPath, type EntryPath } from '../../../shared/brands'
import { containsPath } from '../../../shared/path-containment'
import { entryNamesAllowed, relativePath } from '../../../shared/workflow/paths'
import type { PathLinkTarget, Resolved } from '../../ports/environment-files'
import { pathPlatform } from '../platform'

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

/** Ein Ordner des Pfads fehlt (auch: eine Datei an seiner Stelle) oder lässt sich nicht lesen. */
const unreachable = (error: unknown): Resolved => {
  const code = codeOf(error)
  return { kind: 'unreachable', reason: code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'failed' }
}

const inside = (environmentPath: string, path: string): boolean => containsPath(environmentPath, path, pathPlatform)

/**
 * Der Kern: Erst der Pfad, wie er dasteht (kein `..` hinaus, nicht die Umgebung
 * selbst), dann sein Ordner nach dem Auflösen aller Verweise, zuletzt das Ziel
 * des Eintrags. Das letzte Glied selbst wird nicht aufgelöst. Vorher die
 * Namensregeln des Systems für jeden Eintrag (architecture/56): Unter Windows
 * gilt etwa `a.md:x` als draußen, sonst schriebe man in einen Datenstrom.
 */
export async function resolve(environmentPath: string, entry: unknown): Promise<Resolved> {
  if (typeof entry !== 'string' || !entryNamesAllowed(entry, pathPlatform)) return { kind: 'outside' }
  const full = join(environmentPath, entry)
  if (full === join(environmentPath) || !inside(environmentPath, full)) return { kind: 'outside' }
  let folder: string
  try {
    folder = await realpath(dirname(full))
  } catch (error) {
    return unreachable(error)
  }
  const path = absolutePath(join(folder, basename(full)))
  if (!inside(environmentPath, path)) return { kind: 'outside' }
  let info: Awaited<ReturnType<typeof lstat>>
  try {
    info = await lstat(path)
  } catch (error) {
    return codeOf(error) === 'ENOENT' ? { kind: 'absent', path } : unreachable(error)
  }
  const target = await realpath(path).then(absolutePath, () => undefined)
  if (target === undefined) return { kind: 'link', path, to: 'missing' }
  if (!inside(environmentPath, target)) return { kind: 'link', path, to: 'outside' }
  // Die Umgebung selbst unter anderem Namen, etwa `../UMGEBUNG` unter Windows
  // oder macOS. Ein Verweis auf sie ist nur ein Verweis.
  if (
    !info.isSymbolicLink() &&
    info.isDirectory() &&
    target === (await realpath(environmentPath).catch(() => environmentPath))
  ) {
    return { kind: 'outside' }
  }
  return { kind: 'entry', path, target, entry: entryPath(entry) }
}

/**
 * Wohin der Verweis `path` zeigt. Wie bei `resolve` zählt die Umgebung, wie
 * sie dasteht. Die Art des Ziels steht auch für eines draußen da: Der Baum
 * zeigt einen Verweis auf einen Ordner als Ordner.
 */
export async function linkTarget(environmentPath: string, path: string): Promise<PathLinkTarget> {
  try {
    const target = await realpath(path)
    const kind = (await stat(target)).isDirectory() ? 'folder' : 'file'
    return { kind, where: inside(environmentPath, target) ? 'inside' : 'outside' }
  } catch {
    return 'broken'
  }
}

/**
 * Wie `resolve` gegen die Umgebung, wie sie dasteht (architecture/54): Vorher
 * löste `checkReference` die Umgebung selbst noch einmal auf und nahm damit
 * auch eine Umgebung hinter einem Verweis, die `resolve` ablehnt.
 */
export async function checkReference(environmentPath: string, path: string): Promise<EntryPath | undefined> {
  const relative = relativePath(path)
  if (!relative) return undefined
  const parts = relative.split('/')
  // Der tiefste vorhandene Teil des Pfads muss nach dem Auflösen drinnen liegen.
  for (let depth = parts.length; depth >= 0; depth--) {
    const real = await realpath(join(environmentPath, ...parts.slice(0, depth))).catch(() => undefined)
    if (real !== undefined) return inside(environmentPath, real) ? relative : undefined
    // Ein Verweis ohne Ziel: Die Datei fehlt nur, wenn er auf etwas Fehlendes zeigt.
    if (
      depth === parts.length &&
      (await lstat(join(environmentPath, ...parts)).then(
        () => true,
        () => false
      ))
    ) {
      return undefined
    }
  }
  return undefined
}
