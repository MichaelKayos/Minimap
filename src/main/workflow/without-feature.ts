/**
 * Findet das Feature „Ohne Feature“ im Basisordner oder legt es an (releases/09, D26). Der Import und das Anlegen eines
 * Tickets ohne Feature gehen beide hierüber, darum gibt es den Ordner nur einmal.
 */
import { childEntry, type EntryPath } from '../../shared/brands'
import { fileProblem, type FileProblem } from '../../shared/file-problem'
import { freeFolder, WITHOUT_FEATURE_BUCKET } from '../../shared/workflow/import/bucket'
import { withoutFeatureFolder } from '../../shared/workflow/import/existing'
import { importedSpecMarkdown } from '../../shared/workflow/import/render'
import { queueKey, type BoardWrite } from './board'
import { listFolders, readSpecs } from './import-existing'
import { importTexts } from './import-texts'

/** Legt `path` mit seiner `spec.md` an. Entsteht die Datei nicht, geht auch der leere Ordner wieder. */
async function createBucket(
  { files, environmentPath, language }: BoardWrite,
  path: EntryPath,
  folder: string,
  created: string[]
): Promise<FileProblem | undefined> {
  const made = await files.makeFolder(environmentPath, path)
  if (made !== 'created') return fileProblem(made === 'exists' ? made : made.reason, path)
  const texts = importTexts(language)
  const spec = childEntry(path, 'spec.md')
  const text = importedSpecMarkdown(
    {
      folder,
      title: texts.withoutFeature,
      description: '',
      sunset: false,
      bucket: WITHOUT_FEATURE_BUCKET,
      tickets: []
    },
    texts.file
  )
  const written = await files.createExclusive(environmentPath, spec, text)
  if ('reason' in written) {
    if ((await files.removeEmptyFolder(environmentPath, path)) !== 'removed') created.push(path)
    return fileProblem(written.reason, spec)
  }
  created.push(path, spec)
  return undefined
}

/**
 * Der Name des Ordners „Ohne Feature“ unter `root`, gefunden am Marker in `spec.md`; fehlt er, entsteht er.
 * `created` bekommt, was dabei angelegt wurde. `reserved`: Ordnernamen, die der Aufrufer gleich selbst anlegt.
 */
export async function ensureWithoutFeature(
  write: BoardWrite,
  root: EntryPath,
  created: string[],
  reserved: readonly string[] = []
): Promise<{ folder: string } | FileProblem> {
  return write.state.serially(queueKey(write.environmentPath, root), async () => {
    const existing = await listFolders(write, root)
    if (existing === 'unreadable') return fileProblem('failed', root)
    const found = withoutFeatureFolder(await readSpecs(write, root, existing.folders))
    if (found !== undefined) return { folder: found }
    const used = new Set([...existing.names, ...reserved].map((name) => name.toLowerCase()))
    const folder = freeFolder(importTexts(write.language).withoutFeature, used)
    const path = childEntry(root, folder)
    if (path === undefined) return fileProblem('failed', root)
    return (await createBucket(write, path, folder, created)) ?? { folder }
  })
}
