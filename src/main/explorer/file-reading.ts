/** Einmalige Lesezugriffe der Vorschau, Suche und des Explorers ohne Fenster (dateien/93). */
import { join } from 'node:path'
import { isOwner } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import { pathPlatformFor } from '../../shared/path-containment'
import { projectFileView } from '../ports/data-folder'
import type { EditorProfile } from '../ports/editor-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileReading } from '../ports/file-reading'
import type { PlatformId } from '../ports/host-platform'
import type { ImageNetwork } from '../ports/image-network'
import { readDocumentImage } from './document-image'
import { existingFiles } from './existing-files'
import { loadExternalImage } from './external-image'
import { linkExcerpt } from './markdown-links'
import { markdownCurrent, reviewSource } from './preview'
import { readReviewNotes } from './review-notes'

interface ReadingParts {
  files: EnvironmentFiles
  editor: Pick<EditorProfile, 'readDraft' | 'confirmations'>
  host: PlatformId
  imageNetwork: ImageNetwork
  rules(root: AbsolutePath): Record<string, 'allow' | 'block'>
}

export function createFileReading(parts: ReadingParts): FileReading {
  const platform = pathPlatformFor(parts.host)
  return (root, caller) => {
    const files = projectFileView(parts.files, caller)
    const owner = isOwner(caller)
    const rule = owner ? undefined : parts.files.dataFolder
    return {
      async refusal(path, content) {
        const kind = await files.kind(root, path)
        if (typeof kind !== 'string' && kind.reason === 'outside') return 'outside-scope'
        if (content && (await rule?.credentials(join(root, path), caller, { projects: [root] })))
          return 'credential-file'
        return undefined
      },
      async linkTarget(path) {
        if ((await files.kind(root, path)) === 'folder') return { kind: 'folder', path }
        const [file] = await existingFiles(files, root, [path], platform)
        return file ? { kind: 'file', path: file } : null
      },
      existingFiles: (paths) => existingFiles(files, root, paths, platform),
      reviewSource: ({ path, version }) => reviewSource(files, owner ? parts.editor : undefined, root, path, version),
      markdownCurrent: ({ path, expectedHash }) => markdownCurrent(files, root, path, expectedHash),
      async externalImage(input) {
        if (input.once && !owner) return { reason: 'human-only' }
        return loadExternalImage(parts.imageNetwork, input, () => parts.rules(root))
      },
      documentImage: (path) => readDocumentImage(files, root, path),
      reviewNotes: (path) => readReviewNotes({ files, editor: parts.editor }, root, path),
      async linkExcerpt(input) {
        const excerpt = await linkExcerpt(files, root, input)
        if (rule && excerpt.kind === 'text' && (await rule.namedIn([root], caller))(excerpt.text))
          return { kind: 'missing' }
        return excerpt
      }
    }
  }
}
