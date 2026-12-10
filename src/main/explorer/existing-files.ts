/** Welche Einträge vorhandene Dateien der Umgebung sind, für Dateipfade im Terminal (terminal/55). */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { EnvironmentFiles } from '../ports/environment-files'

/**
 * Je Eintrag `true` nur für eine Datei in der Umgebung, auch über einen
 * Verweis, dessen Ziel darin liegt (`EnvironmentFiles.kind`). Ein Ordner, ein
 * fehlender Eintrag und jeder Grund des Ports sind `false`.
 */
export function existingFiles(
  files: Pick<EnvironmentFiles, 'kind'>,
  environmentPath: AbsolutePath,
  entries: readonly EntryPath[]
): Promise<boolean[]> {
  return Promise.all(entries.map(async (entry) => (await files.kind(environmentPath, entry)) === 'file'))
}
