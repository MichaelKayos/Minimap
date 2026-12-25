/**
 * Steht fest, dass eine Sandbox geht (ADR 0048)? Ihre Markierung hält es fest, bevor die erste Datei verschwindet: Nur
 * einen so vermerkten Rest bringt der nächste Start ohne neues Zählen zu Ende. Jedes Beiseitelegen beginnt mit einem
 * von beiden, damit nie ein alter Vermerk gilt.
 */
import type { AbsolutePath } from '../../shared/brands'
import {
  parseSandboxMarker,
  SANDBOX_MARKER_PATH,
  withDeletionSettled,
  withoutDeletionSettled
} from '../../shared/sandbox/marker'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Vermerkt es; ob es jetzt wirklich dort steht. */
export async function settle(
  files: Pick<EnvironmentFiles, 'update'>,
  folder: AbsolutePath,
  at: number
): Promise<boolean> {
  const written = await files.update(folder, SANDBOX_MARKER_PATH, (text) => withDeletionSettled(text, at))
  return !('reason' in written) && parseSandboxMarker(written.text)?.deletionSettledAt === at
}

/** Nimmt einen Vermerk weg, den ein Absturz vor dem Umbenennen stehen ließ; ob jetzt sicher keiner dort steht. */
export async function unsettle(
  files: Pick<EnvironmentFiles, 'readText' | 'update'>,
  folder: AbsolutePath
): Promise<boolean> {
  const read = await files.readText(folder, SANDBOX_MARKER_PATH)
  if ('reason' in read) return false
  if (parseSandboxMarker(read.text)?.deletionSettledAt === undefined) return true
  return !('reason' in (await files.update(folder, SANDBOX_MARKER_PATH, withoutDeletionSettled)))
}
