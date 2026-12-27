/** Wo die Whiteboards einer Umgebung liegen (app-whiteboards/07). */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { DEFAULT_WHITEBOARDS, ENVIRONMENT_FILE } from '../../shared/environment-file/model'
import { readEnvironmentText } from '../../shared/environment-file/read'
import type { FileReason, Refused } from '../../shared/file-problem'
import { samePath } from '../../shared/whiteboard/path-match'
import { relativePath } from '../../shared/workflow/paths'
import type { EnvironmentFiles } from '../ports/environment-files'

const DEFAULT_LOCATION = childEntry(ROOT_ENTRY, DEFAULT_WHITEBOARDS)

type Files = Pick<EnvironmentFiles, 'list' | 'readText'>

/**
 * Der Ordner so geschrieben, wie er auf der Platte heißt: Windows und macOS finden `skizzen` auch als `Skizzen`, die
 * Suche nennt ihn dann aber `Skizzen`, und zwei Schreibweisen eines Pfads gälten als zwei Boards. Was es noch nicht gibt,
 * bleibt, wie es dasteht.
 */
async function asOnDisk(files: Files, environment: AbsolutePath, folder: EntryPath): Promise<EntryPath> {
  let found = ROOT_ENTRY
  for (const named of folder.split('/')) {
    const entries = await files.list(environment, found)
    const names = Array.isArray(entries) ? entries.filter(({ kind }) => kind !== 'file').map(({ name }) => name) : []
    const name = names.includes(named) ? named : names.find((one) => samePath(one, named))
    const next = childEntry(found, name ?? named)
    if (!next) return folder
    found = next
  }
  return found
}

/**
 * Der Ordner der Whiteboards, relativ zur Umgebung: `whiteboards` in `ENVIRONMENT.md`, bei jedem Auflisten und jeder
 * neuen Datei frisch gelesen, in der Schreibweise der Platte. Fehlt die Datei oder das Feld oder taugt der Inhalt nicht,
 * gilt die Vorgabe (ADR 0038); lässt sie sich gerade nicht lesen, der Grund, sonst landete ein Whiteboard am falschen Ort.
 */
export async function whiteboardLocation(
  files: Files,
  environment: AbsolutePath
): Promise<EntryPath | Refused<FileReason>> {
  const file = await files.readText(environment, ENVIRONMENT_FILE)
  if ('reason' in file && file.reason !== 'missing' && file.reason !== 'not-text') return file
  const read = 'text' in file ? readEnvironmentText(file.text) : undefined
  const named = read?.kind === 'ok' ? read.fields.whiteboards : null
  return asOnDisk(files, environment, (named && relativePath(named)) || DEFAULT_LOCATION)
}
