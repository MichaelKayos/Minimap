/** Anfragen des Bereichs Vorschau. */
import { markdownPath } from '../../../shared/markdown-draft'
import { is } from 'valibot'
import { preview } from '../../../shared/contract/preview'
import type { ImageNetwork } from '../../ports/image-network'
import type { Settings } from '../../settings'
import type { EditorProfile } from '../../ports/editor-profile'
import {
  reviewCurrent,
  reviewSource,
  markdownCurrent,
  createMarkdownHistory,
  exportDiagram,
  saveDocumentImage,
  loadExternalImage,
  readDocumentImage,
  type PreviewWatch,
  openEntry,
  saveFile,
  readReviewNotes,
  saveReviewNote
} from '../../explorer'
import type { SystemHost } from '../../host'
import type { WindowRegistry } from '../../ports/window-registry'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/connection-scope'
import { environmentPathIn } from './window'

/** Was die Routen der Vorschau brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface PreviewParts {
  imageNetwork: ImageNetwork
  editor: EditorProfile
  settings: Pick<Settings, 'get'>
  host: PlatformId
  files: EnvironmentFiles
  registry: Pick<WindowRegistry, 'environmentOf'>
  system: Pick<SystemHost, 'dialog' | 'shell'>
  scopeOf: ScopeOf
  /** Die Vorschau je Fenster, einmal im Zusammenbau gebaut (architecture/99). */
  previews: PreviewWatch
  log: Pick<Logger, 'error'>
}

export function routePreview(router: AppRouter, parts: PreviewParts): Disposable {
  const { files, registry } = parts
  const environmentPathOf = environmentPathIn(registry)
  const history = createMarkdownHistory(parts.editor.history, () => {
    const policy = parts.settings.get('markdownHistory')
    return { ...policy, bytes: policy.mib * 1024 * 1024 }
  })
  return router.area(preview, {
    reviewSource: ({ path, version }, sender) =>
      reviewSource(files, parts.editor, environmentPathOf(sender), path, version),
    reviewCurrent: ({ path, version }, sender) =>
      reviewCurrent(files, parts.editor, environmentPathOf(sender), path, version),
    markdownCurrent: ({ path, expectedHash }, sender) =>
      markdownCurrent(files, environmentPathOf(sender), path, expectedHash),
    externalImage: (request, sender) => {
      const root = environmentPathOf(sender)
      return loadExternalImage(parts.imageNetwork, request, () => parts.settings.get('markdownImageAccess')[root] ?? {})
    },
    markdownHistory: (input, sender) => history.run(environmentPathOf(sender), input),
    exportDiagram: (request, sender) => exportDiagram(files, environmentPathOf(sender), request),
    saveDocumentImage: (request, sender) => saveDocumentImage(files, environmentPathOf(sender), request),
    readMarkdownDraft: (path, sender) => parts.editor.readDraft(environmentPathOf(sender), path),
    writeMarkdownDraft: (change, sender) => parts.editor.writeDraft(environmentPathOf(sender), change),
    documentImage: (path, sender) => readDocumentImage(files, environmentPathOf(sender), path),
    reviewNotes: (path, sender) => readReviewNotes(parts, environmentPathOf(sender), path),
    saveReviewNote: (change, sender) => saveReviewNote(parts, environmentPathOf(sender), change, 'user'),
    show: ({ slot, path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) parts.previews.showPreview(environment.path, slot, path, sender)
    },
    openFile: async (path, sender) => (await openEntry(parts, environmentPathOf(sender), path, sender)) ?? null,
    save: ({ path, text, expectedHash, overwrite }, sender) => {
      const root = environmentPathOf(sender)
      return saveFile(
        files,
        root,
        path,
        text,
        expectedHash,
        overwrite,
        is(markdownPath, path) ? (previous) => history.automatic(root, path, previous) : undefined
      )
    }
  })
}
