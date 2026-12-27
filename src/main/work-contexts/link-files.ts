/**
 * Die Fassung verknüpfter Dateien in einer Arbeitskopie (Ticket 57, Forschung 48): Ticket und
 * Datei als Prüfsumme ihres Texts mit einheitlichen Zeilenenden, ein Feature als vorhandener
 * Ordner, ein Branch als vorhandene Referenz im gemeinsamen Git-Ordner. Gelesen wird nur in der
 * Arbeitskopie des Fensters, nichts geschrieben; ein gemeinsamer Projektbestand gibt keinen
 * weiteren Dateizugriff.
 */
import { createHash } from 'node:crypto'
import path from 'node:path'
import { looseRefPath, packedRefHash } from '../../shared/git/git-location'
import type { CheckoutFacts } from '../../shared/work-contexts/binding'
import { linkStatus, type LinkKind, type LinkStatus, type WorkContextLink } from '../../shared/work-contexts/links'
import type { GitFiles } from '../ports/git-files'

export type LinkFiles = Pick<GitFiles, 'kind' | 'readTextInside' | 'readTextLimited'>

/** Größer gelesen wird keine verknüpfte Datei; eine größere gilt als nicht prüfbar. */
const MAX_BYTES = 2 * 1024 * 1024
const FOLDER = 'folder'

type Root = Exclude<CheckoutFacts, { kind: 'unreadable' }>

async function branchExists(root: Root, name: string, files: LinkFiles): Promise<boolean | undefined> {
  if (root.kind !== 'git') return undefined
  const ref = `refs/heads/${name}`
  if ((await files.kind(looseRefPath(root.anchorPath, ref, path))) === 'file') return true
  const packed = await files.readTextLimited?.(path.join(root.anchorPath, 'packed-refs'), MAX_BYTES)
  return packed !== undefined && packedRefHash(packed, ref) !== undefined
}

/** Die heutige Fassung; `undefined`, wenn es die Datei oder den Branch hier nicht gibt, `null` nicht prüfbar. */
export async function versionOf(
  root: Root,
  kind: LinkKind,
  ref: string,
  files: LinkFiles
): Promise<string | undefined | null> {
  if (kind === 'branch') {
    const exists = await branchExists(root, ref, files)
    return exists === undefined ? null : exists ? ref : undefined
  }
  if (kind === 'feature')
    return (await files.kind(path.join(root.path, ...ref.split('/')))) === 'directory' ? FOLDER : undefined
  if (!files.readTextInside) return null
  const text = await files.readTextInside(root.path, ref, MAX_BYTES)
  // Nur andere Zeilenenden sind dieselbe Fassung: git mit core.autocrlf legt unter Windows CRLF ab.
  return text === undefined ? undefined : createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex')
}

/** Der Zustand einer Verknüpfung in der Arbeitskopie des Fensters. */
export async function statusOf(root: Root, link: WorkContextLink, files: LinkFiles): Promise<LinkStatus> {
  const now = await versionOf(root, link.kind, link.ref, files)
  if (now === null) return 'unknown'
  // Ein Branch hat keine Fassung: Es zählt nur, ob es ihn gibt.
  return link.kind === 'branch' ? (now === undefined ? 'missing' : 'current') : linkStatus(link.version, now)
}
