/**
 * Die `.gitignore`-Regeln für `list_dir` (G14): die Dateien vom Arbeitsordner bis zum gelisteten Ordner, die
 * tiefste zuerst, wie Git sie liest. Gelesen über den Datei-Port; eine fehlende oder unlesbare Datei zählt nicht.
 */
import ignore, { type Ignore } from 'ignore'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'

type Rules = { base: string; matcher: Ignore }[]

/** Die Ordner von der Wurzel bis `folder`, `folder` zuletzt. */
const chain = (folder: EntryPath): EntryPath[] => {
  const parts = folder ? folder.split('/') : []
  return [ROOT_ENTRY, ...parts.map((_, index) => parts.slice(0, index + 1).join('/') as EntryPath)]
}

export async function rulesFor(files: EnvironmentFiles, root: AbsolutePath, folder: EntryPath): Promise<Rules> {
  const rules: Rules = []
  for (const base of chain(folder)) {
    const read = await files.readText(root, childEntry(base, '.gitignore'))
    if (!('reason' in read)) rules.unshift({ base: base ? `${base}/` : '', matcher: ignore().add(read.text) })
  }
  return rules
}

/** Ob `path` (relativ zur Wurzel) nach den Regeln wegfällt; ein Ordner mit `folder`. Die tiefste Regel entscheidet. */
export function isIgnored(path: EntryPath, folder: boolean, rules: Rules): boolean {
  for (const { base, matcher } of rules) {
    if (!path.startsWith(base)) continue
    const result = matcher.test(folder ? `${path.slice(base.length)}/` : path.slice(base.length))
    if (result.unignored) return false
    if (result.ignored) return true
  }
  return false
}
