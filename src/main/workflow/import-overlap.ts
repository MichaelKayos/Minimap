/**
 * Überschneiden sich Quelle eines Imports und Basisordner (Spec
 * anforderungen-importieren, Entscheidung 9)? Liegt der eine im anderen,
 * schriebe der Import in die Quelle. Verglichen werden die aufgelösten Pfade
 * (Verweise, Junctions, Schreibweise des Systems), Groß- und Kleinschreibung
 * nach den Regeln der Plattform (`containsPath`). Lässt sich eine Seite nicht
 * auflösen, gilt das als Ablehnung, nie als „außerhalb“. Geprüft bei der Wahl
 * und noch einmal vor dem Schreiben: Der Basisordner kann sich geändert haben.
 */
import { join } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import type { MarkdownSource } from '../ports/markdown-source'
import { workflowConfigOf } from './follow'

type OverlapParts = Parameters<typeof workflowConfigOf>[0] & { markdownSource: Pick<MarkdownSource, 'realFolder'> }

/** `overlaps`: einer liegt im anderen; `unresolved`: eine Seite ließ sich nicht auflösen; sonst `undefined`. */
export async function importOverlap(
  parts: OverlapParts,
  environment: AbsolutePath,
  source: string,
  platform: PathPlatform
): Promise<'overlaps' | 'unresolved' | undefined> {
  const root = join(environment, ...(await workflowConfigOf(parts, environment)).root.split('/'))
  const [realRoot, realSource] = await Promise.all([
    parts.markdownSource.realFolder(root),
    parts.markdownSource.realFolder(source)
  ])
  if (realRoot === undefined || realSource === undefined) return 'unresolved'
  return containsPath(realSource, realRoot, platform) || containsPath(realRoot, realSource, platform)
    ? 'overlaps'
    : undefined
}
