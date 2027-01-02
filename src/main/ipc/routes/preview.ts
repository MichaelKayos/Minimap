/** Anfragen des Bereichs Vorschau. */
import {
  filesReviewCurrent,
  filesReviewSource,
  filesMarkdownCurrent,
  filesReviewNotes,
  filesExternalImage,
  filesDocumentImage
} from '../../../shared/agent-api/operations/read-files'
import { fileShowPreview } from '../../../shared/agent-api/operations/watch-files'
import { askAsWindow, type AgentOperationParts } from './agent-operations'
import { askExplained, askOperation } from './gate-answers'
import { markdownPath } from '../../../shared/markdown-draft'
import { is, parse } from 'valibot'
import { preview } from '../../../shared/contract/preview'
import type { Settings } from '../../settings'
import type { EditorProfile } from '../../ports/editor-profile'
import {
  createMarkdownHistory,
  exportDiagram,
  saveDocumentImage,
  openEntry,
  saveFile,
  saveReviewNote
} from '../../explorer'
import type { SystemHost } from '../../host'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { PlatformId } from '../../ports/host-platform'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import { environmentPathIn } from './window'

/** Was die Routen der Vorschau brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface PreviewParts extends AgentOperationParts {
  editor: EditorProfile
  settings: Pick<Settings, 'get'>
  host: PlatformId
  files: EnvironmentFiles
  system: Pick<SystemHost, 'dialog' | 'shell'>
  log: Pick<Logger, 'error'>
}

function image({ data, mimeType }: { data: string; mimeType: string }) {
  return { data: Buffer.from(data, 'base64'), mimeType }
}

export function routePreview(router: AppRouter, parts: PreviewParts): Disposable {
  const { files, registry } = parts
  const environmentPathOf = environmentPathIn(registry)
  const history = createMarkdownHistory(parts.editor.history, () => {
    const policy = parts.settings.get('markdownHistory')
    return { ...policy, bytes: policy.mib * 1024 * 1024 }
  })
  const source = askExplained(parts, filesReviewSource)
  const current = askExplained(parts, filesReviewCurrent)
  const markdown = askExplained(parts, filesMarkdownCurrent)
  const external = askOperation(parts, filesExternalImage)
  const document = askExplained(parts, filesDocumentImage)
  const notes = askExplained(parts, filesReviewNotes)
  return router.area(preview, {
    reviewSource: async (request, sender) => {
      const answer = await source(request, sender)
      return 'reason' in answer ? null : answer.value
    },
    reviewCurrent: async (request, sender) => {
      const answer = await current(request, sender)
      return 'reason' in answer ? false : answer.value
    },
    markdownCurrent: async (request, sender) => {
      const answer = await markdown(request, sender)
      return 'reason' in answer ? false : answer.value
    },
    externalImage: async (request, sender) => {
      const answer = await external(request, sender)
      return 'data' in answer ? image(answer) : answer
    },
    markdownHistory: (input, sender) => history.run(environmentPathOf(sender), input),
    exportDiagram: (request, sender) => exportDiagram(files, environmentPathOf(sender), request),
    saveDocumentImage: (request, sender) => saveDocumentImage(files, environmentPathOf(sender), request),
    readMarkdownDraft: (path, sender) => parts.editor.readDraft(environmentPathOf(sender), path),
    writeMarkdownDraft: (change, sender) => parts.editor.writeDraft(environmentPathOf(sender), change),
    documentImage: async (path, sender) => {
      const answer = await document({ path }, sender)
      if ('reason' in answer)
        return { reason: answer.reason === 'outside-scope' ? ('outside' as const) : answer.reason }
      return image(answer.value)
    },
    reviewNotes: async (path, sender) => {
      const answer = await notes({ path: parse(filesReviewNotes.input.entries.path, path) }, sender)
      if ('reason' in answer)
        return { reason: answer.reason === 'outside-scope' ? ('outside' as const) : answer.reason }
      return answer.value
    },
    saveReviewNote: (change, sender) => saveReviewNote(parts, environmentPathOf(sender), change, 'user'),
    show: async (input, sender) => {
      await askAsWindow(parts, fileShowPreview.id, input, sender)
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
