/**
 * Pfade aus der Oberfläche auflösen und prüfen, dass sie in der Umgebung
 * liegen (technik/71): die eine Stelle dafür, mit `node:fs`. Vorher gab es
 * sieben Varianten (`explorer/entries`, `explorer/save`, `explorer/canvas-file`,
 * `explorer/delete`, `folders`, `workflow/read`, `workflow/write`).
 *
 * Die Prüfung ist `containsPath` nach den Regeln des Systems, nie der
 * nachsichtige `cwdMatches`.
 */
import { lstat, realpath } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { containsPath } from '../../../shared/path-containment'
import { relativePath } from '../../../shared/workflow/paths'
import type { EntryPaths, Resolved } from '../../ports/environment-files'
import { pathPlatform } from '../platform'

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

const inside = (environmentPath: string, path: string): boolean => containsPath(environmentPath, path, pathPlatform)

/**
 * Der Kern: Erst der Pfad, wie er dasteht (kein `..` hinaus, nicht die Umgebung
 * selbst), dann sein Ordner nach dem Auflösen aller Verweise, zuletzt das Ziel
 * des Eintrags. Das letzte Glied selbst wird nicht aufgelöst.
 */
export async function resolve(environmentPath: string, entry: unknown): Promise<Resolved> {
  if (typeof entry !== 'string') return { kind: 'outside' }
  const full = join(environmentPath, entry)
  if (full === join(environmentPath) || !inside(environmentPath, full)) return { kind: 'outside' }
  let folder: string
  try {
    folder = await realpath(dirname(full))
  } catch (error) {
    return { kind: 'unreachable', code: codeOf(error) }
  }
  const path = join(folder, basename(full))
  if (!inside(environmentPath, path)) return { kind: 'outside' }
  let info: Awaited<ReturnType<typeof lstat>>
  try {
    info = await lstat(path)
  } catch (error) {
    const code = codeOf(error)
    return code === 'ENOENT' ? { kind: 'absent', path } : { kind: 'unreachable', code }
  }
  const target = await realpath(path).catch(() => undefined)
  if (target === undefined) return { kind: 'link', path, to: 'missing' }
  if (!inside(environmentPath, target)) return { kind: 'link', path, to: 'outside' }
  // Die Umgebung selbst unter anderem Namen, etwa `../UMGEBUNG` unter Windows
  // oder macOS. Ein Verweis auf sie ist nur ein Verweis.
  if (!info.isSymbolicLink() && info.isDirectory() && target === (await realpath(environmentPath).catch(() => environmentPath))) {
    return { kind: 'outside' }
  }
  return { kind: 'entry', path, target }
}

export async function resolveEntry(environmentPath: string, entry: unknown): Promise<EntryPaths | undefined> {
  const found = await resolve(environmentPath, entry)
  if (found.kind === 'entry') return { path: found.path, target: found.target }
  if (found.kind === 'link') return { path: found.path, target: undefined }
  return undefined
}

export async function resolveNew(
  environmentPath: string,
  entry: string
): Promise<{ path: string } | 'exists' | 'outside' | 'missing'> {
  const found = await resolve(environmentPath, entry)
  switch (found.kind) {
    case 'absent':
      return { path: found.path }
    case 'entry':
    case 'link':
      return 'exists'
    case 'outside':
      return 'outside'
    case 'unreachable':
      return 'missing'
  }
}

export async function checkReference(environmentPath: string, path: string): Promise<string | undefined> {
  const relative = relativePath(path)
  if (!relative) return undefined
  const parts = relative.split('/')
  const environmentReal = await realpath(environmentPath).catch(() => environmentPath)
  // Der tiefste vorhandene Teil des Pfads muss nach dem Auflösen drinnen liegen.
  for (let depth = parts.length; depth >= 0; depth--) {
    const real = await realpath(join(environmentPath, ...parts.slice(0, depth))).catch(() => undefined)
    if (real !== undefined) return inside(environmentReal, real) ? relative : undefined
    // Ein Verweis ohne Ziel: Die Datei fehlt nur, wenn er auf etwas Fehlendes zeigt.
    if (depth === parts.length && (await lstat(join(environmentPath, ...parts)).then(() => true, () => false))) {
      return undefined
    }
  }
  return undefined
}
