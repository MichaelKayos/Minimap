import * as v from 'valibot'
import { childEntry, type AbsolutePath } from '../../shared/brands'
import { ideaVersion, type IdeaFailure, type IdeaRequest, type IdeaVersion } from '../../shared/contract/ideation'
import type { EnvironmentFiles } from '../ports/environment-files'
import { STUDIO_FOLDER } from './read'

const folder = childEntry(STUDIO_FOLDER, 'ideas')
const stored = v.pipe(v.string(), v.parseJson(), v.strictObject({ version: ideaVersion, digest: v.string() }))
const storage = { reason: 'storage' } as const
const cancelled = { reason: 'cancelled' } as const

function paths(id: string) {
  if (!v.is(ideaVersion.entries.id, id)) return
  const dir = childEntry(folder, id)
  if (dir) return { dir, metadata: childEntry(dir, 'version.json'), html: childEntry(dir, 'index.html') }
  return
}

async function load(files: EnvironmentFiles, root: AbsolutePath, id: string) {
  const entry = paths(id)
  if (!entry) return
  const data = await files.readText(root, entry.metadata, { maxBytes: 65536 })
  if ('reason' in data) return
  const parsed = v.safeParse(stored, data.text)
  if (!parsed.success) return
  const { version, digest } = parsed.output
  if (version.id !== id || version.path !== entry.html) return
  return { version, digest, entry }
}

/** Nur vollständige, eindeutig ihrem eigenen Ordner zugeordnete Versionen anzeigen. */
export async function ideaHistory(
  files: EnvironmentFiles,
  root: AbsolutePath
): Promise<{ versions: IdeaVersion[] } | IdeaFailure> {
  const entries = await files.list(root, folder)
  if ('reason' in entries) return entries.reason === 'missing' ? { versions: [] } : storage
  const versions: IdeaVersion[] = []
  for (const entry of entries) {
    if (entry.kind !== 'folder') continue
    const saved = await load(files, root, entry.name)
    if (saved && (await files.kind(root, saved.entry.html, { follow: false })) === 'file') versions.push(saved.version)
  }
  return { versions: versions.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }
}

/** Kein nachträglich bearbeitetes HTML als ursprünglichen Entwurf weitergeben. */
export async function previousIdea(
  files: EnvironmentFiles,
  root: AbsolutePath,
  request: IdeaRequest
): Promise<{ html?: string } | IdeaFailure> {
  if (!request.parent) return {}
  const saved = await load(files, root, request.parent)
  if (!saved || saved.version.idea !== request.idea) return { reason: 'missing' }
  const read = await files.readText(root, saved.entry.html, { maxBytes: 40000 })
  if ('reason' in read || files.hash.sha256OfText(read.text) !== saved.digest) return { reason: 'missing' }
  return { html: read.text }
}

/** Die Metadaten veröffentlichen den Stand erst, wenn die Seite vollständig ist. */
export async function saveIdea(
  files: EnvironmentFiles,
  root: AbsolutePath,
  id: string,
  request: IdeaRequest,
  html: string,
  current: () => boolean
): Promise<IdeaVersion | IdeaFailure> {
  if (!current()) return cancelled
  const entry = paths(id)
  if (!entry || (await files.makeFolder(root, entry.dir, { parents: true })) !== 'created') return storage
  const { research: _research, ...fields } = request
  const version = { ...fields, id, createdAt: new Date().toISOString(), path: entry.html }
  const page = await files.createExclusive(root, entry.html, html, async () => current())
  if ('reason' in page) return current() ? storage : cancelled
  const text = JSON.stringify({ version, digest: files.hash.sha256OfText(html) })
  const meta = await files.createExclusive(root, entry.metadata, text, async () => current())
  if (!('reason' in meta)) return version
  await files.remove(root, entry.html, { expect: { version: page.version } })
  return current() ? storage : cancelled
}
